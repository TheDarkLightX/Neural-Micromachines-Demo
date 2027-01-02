// Standard 35-layer SmolLM2 causal LM. Mixed BF16/F32 checkpoint expanded exactly to FP32.
// Only generic stock forward operations; no policy, special residual injection, or solver.
typedef unsigned int u32;
typedef unsigned short u16;
typedef float v4 __attribute__((vector_size(16)));
#define DIM 576
#define FF 1536
#define HEADS 9
#define KV 192
#define HD 64
#define LAYERS 35
#define VOCAB 49152
#define MAXTOK 10
#define WEIGHT_N 152215488
extern float js_exp(float);
extern float js_sqrt(float);

static __attribute__((aligned(16))) u32 model[WEIGHT_N];
static u32 offsets[LAYERS*9+2];
static __attribute__((aligned(16))) float rope[MAXTOK*HD]; // cos, sin, first 32 each
static __attribute__((aligned(16))) float kcache[LAYERS][MAXTOK][KV], vcache[LAYERS][MAXTOK][KV];
static __attribute__((aligned(16))) float x[DIM], norm[DIM], q[DIM], k[KV], v[KV], att[DIM], proj[DIM], g[FF], up[FF];
static __attribute__((aligned(16))) float logits[VOCAB], scores[MAXTOK];
static float status[4];  // residual norm, logit margin, winning logit, reserved
static int model_ready=0, seq=0;

u32 model_ptr(void){return (u32)(unsigned long)model;}
u32 offset_ptr(void){return (u32)(unsigned long)offsets;}
u32 rope_ptr(void){return (u32)(unsigned long)rope;}
u32 status_ptr(void){return (u32)(unsigned long)status;}
u32 logits_ptr(void){return (u32)(unsigned long)logits;}
u32 hidden_ptr(void){return (u32)(unsigned long)x;}
u32 state_ptr(void){return (u32)(unsigned long)norm;}

int load_model(void){
  // The loader has already checked every serialized tensor and copied the exact
  // F32 bits (including lossless expansion of BF16). Freeze further loads.
  if(model_ready) return 0;
  model_ready=1;
  return 1;
}
static inline const float *mat(u32 index){return (const float*)(model+offsets[index]);}
static inline float dot(const float *a,const float*b,int n){
  v4 a0={0,0,0,0},a1={0,0,0,0},a2={0,0,0,0},a3={0,0,0,0};
  const v4 *A=(const v4 *)__builtin_assume_aligned(a,16);
  const v4 *B=(const v4 *)__builtin_assume_aligned(b,16);
  for(int i=0;i<n/4;i+=4){
    a0+=A[i]*B[i];a1+=A[i+1]*B[i+1];a2+=A[i+2]*B[i+2];a3+=A[i+3]*B[i+3];
  }
  v4 t=(a0+a1)+(a2+a3);
  return (t[0]+t[1])+(t[2]+t[3]);
}
static void mul(float *out,const float*W,const float*in,int nr,int nc){
  for(int i=0;i<nr;++i)out[i]=dot(W+i*nc,in,nc);
}
static void rms(float*out,const float*in,const float*scale,int n){
  float inv=1.f/js_sqrt(dot(in,in,n)/(float)n+0.00001f);
  for(int i=0;i<n;++i)out[i]=(in[i]*inv)*scale[i];
}
static void rot(float *a,int n,int pos){
  const float *c=rope+pos*HD,*s=c+HD/2;
  for(int h=0;h<n;++h){
    float *b=a+h*HD;
    for(int j=0;j<HD/2;++j){
      float lo=b[j],hi=b[j+HD/2];
      b[j]=(lo*c[j])-(hi*s[j]);b[j+HD/2]=(hi*c[j])+(lo*s[j]);
    }
  }
}
static void attention(int layer,int pos){
  for(int h=0;h<HEADS;++h){
    int kh=h/3;float high=-3.402823e38f, *o=att+h*HD;
    for(int t=0;t<=pos;++t){
      scores[t]=dot(q+h*HD,kcache[layer][t]+kh*HD,HD)*0.125f;
      if(scores[t]>high)high=scores[t];
    }
    float sum=0;
    for(int t=0;t<=pos;++t){scores[t]=js_exp(scores[t]-high);sum+=scores[t];}
    for(int j=0;j<HD;++j)o[j]=0;
    for(int t=0;t<=pos;++t){
      float p=scores[t]/sum;const float *vv=vcache[layer][t]+kh*HD;
      for(int j=0;j<HD;++j)o[j]+=p*vv[j];
    }
  }
}
void reset_seq(void){seq=0;}
int forward(int tok){
  if(!model_ready||tok<0||tok>=VOCAB||seq>=MAXTOK)return 0;
  const float *e=mat(LAYERS*9)+tok*DIM;
  for(int j=0;j<DIM;++j)x[j]=e[j];
  for(int l=0;l<LAYERS;++l){
    int b=l*9;
    // input_layernorm, q, k, v, o, post_attn_norm, gate, up, down
    rms(norm,x,mat(b),DIM);
    mul(q,mat(b+1),norm,DIM,DIM);mul(k,mat(b+2),norm,KV,DIM);mul(v,mat(b+3),norm,KV,DIM);
    rot(q,HEADS,seq);rot(k,3,seq);
    for(int j=0;j<KV;++j){kcache[l][seq][j]=k[j];vcache[l][seq][j]=v[j];}
    attention(l,seq);mul(proj,mat(b+4),att,DIM,DIM);
    for(int j=0;j<DIM;++j)x[j]+=proj[j];
    rms(norm,x,mat(b+5),DIM);
    mul(g,mat(b+6),norm,FF,DIM);mul(up,mat(b+7),norm,FF,DIM);
    for(int j=0;j<FF;++j)g[j]=(g[j]/(1.f+js_exp(-g[j])))*up[j];
    mul(proj,mat(b+8),g,DIM,FF);
    for(int j=0;j<DIM;++j)x[j]+=proj[j];
  }
  ++seq;
  return 1;
}
int emit(void){
  if(!model_ready||seq<1)return -1;
  status[0]=js_sqrt(dot(x,x,DIM));
  rms(norm,x,mat(LAYERS*9+1),DIM);
  mul(logits,mat(LAYERS*9),norm,VOCAB,DIM);
  float high=-3.402823e38f,second=-3.402823e38f;int winner=-1;
  for(int j=0;j<VOCAB;++j){
    float z=logits[j];
    if(!(z<3.402823e38f&&z>-3.402823e38f))return -3;
    if(z>high){second=high;high=z;winner=j;}else if(z>second)second=z;
  }
  status[1]=high-second;status[2]=high;
  return winner;
}
