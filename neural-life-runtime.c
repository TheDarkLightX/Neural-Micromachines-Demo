// Fixed SmolLM2-135M BF16 checkpoint / FP32 inference. No model training or parameter writes after init.
typedef unsigned int u32;
typedef unsigned short u16;
typedef float v4 __attribute__((vector_size(16)));
#define DIM 576
#define FF 1536
#define HEADS 9
#define KV 192
#define HD 64
#define LAYERS 30
#define VOCAB 49152
#define MAXTOK 64
#define WEIGHT_N 134515008
#define PROTO_N 3460
extern float js_exp(float);
extern float js_sqrt(float);

static __attribute__((aligned(16))) u32 model[WEIGHT_N];
static u32 offsets[LAYERS*9+2];
static __attribute__((aligned(16))) float protocol[PROTO_N]; // [4 x DIM reader, 4 bias, 2 x DIM fixed directions]
static __attribute__((aligned(16))) float rope[MAXTOK*HD]; // cos, sin, first 32 each
static __attribute__((aligned(16))) float kcache[LAYERS][MAXTOK][KV], vcache[LAYERS][MAXTOK][KV];
static __attribute__((aligned(16))) float x[DIM], norm[DIM], q[DIM], k[KV], v[KV], att[DIM], proj[DIM], g[FF], up[FF];
static __attribute__((aligned(16))) float logits[VOCAB], scores[MAXTOK], board[25], answer[25], rule[19];
static float status[4];  // residual norm, logit margin, winning logit, reserved
static int model_ready=0, seq=0, fixed_rule=1;

u32 model_ptr(void){return (u32)(unsigned long)model;}
u32 offset_ptr(void){return (u32)(unsigned long)offsets;}
u32 protocol_ptr(void){return (u32)(unsigned long)protocol;}
u32 rope_ptr(void){return (u32)(unsigned long)rope;}
u32 status_ptr(void){return (u32)(unsigned long)status;}
u32 rule_ptr(void){return (u32)(unsigned long)rule;}
u32 board_ptr(void){return (u32)(unsigned long)board;}
u32 answer_ptr(void){return (u32)(unsigned long)answer;}
u32 logits_ptr(void){return (u32)(unsigned long)logits;}
u32 hidden_ptr(void){return (u32)(unsigned long)x;}
u32 state_ptr(void){return (u32)(unsigned long)norm;}

int load_model(void){
  if(model_ready) return 0;
  // Raw public BF16 bytes occupy first half of array; expand backwards exactly.
  u16 *raw=(u16*)model;
  for(int i=WEIGHT_N-1;i>=0;--i)model[i]=(u32)raw[i]<<16;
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
static float clamp(float a){return a<0?0:a>1?1:a;}
static float read_symbol(int tok,int i){
  return clamp(dot(mat(LAYERS*9)+tok*DIM,protocol+i*DIM,DIM)+protocol[4*DIM+i]);
}
int check_reader(void){
  if(!model_ready)return 0;
  int ids[4]={32,33,19,45};
  for(int tok=0;tok<VOCAB;++tok)
    for(int i=0;i<4;++i)
      if(read_symbol(tok,i)!=(tok==ids[i]?1.f:0.f))return 0;
  return 1;
}
int read_board_cell(int i,int tok){
  if(i<0||i>=25||(tok!=32&&tok!=33))return 0;
  float a=read_symbol(tok,0),b=read_symbol(tok,1);
  if(a+b!=1.f||read_symbol(tok,2)!=0||read_symbol(tok,3)!=0)return 0;
  board[i]=b;return 1;
}
static float relu(float a){return a>0?a:0;}
static float network(float z){
  if(fixed_rule) return relu(z-4)-relu(z-5)-relu(z-7)+relu(z-8);
  float y=rule[0]+rule[1]*z;
  for(int j=1;j<=16;++j)y+=rule[j+1]*relu(z-j);
  return y;
}
void use_rule(int fixed){fixed_rule=fixed!=0;}
float neighborhood(int mask){
  // Fixed affine neuron first: center + 2 × sum eight neighbors.
  float z=(float)(mask&1);
  for(int j=1;j<=8;++j)z+=2.f*((mask>>j)&1);
  return network(z);
}
int compute_board(void){
  for(int i=0;i<5;++i)for(int j=0;j<5;++j){
    float z=board[5*i+j];
    for(int a=-1;a<=1;++a)for(int b=-1;b<=1;++b)
      if(a||b)z+=2.f*board[5*((i+a+5)%5)+(j+b+5)%5];
    float y=network(z);
    if(y!=0.f&&y!=1.f)return 0;
    answer[5*i+j]=y;
  }
  return 1;
}
int emit(int direction){
  if(!model_ready||seq<1||direction<-1||direction>1)return -1;
  status[0]=js_sqrt(dot(x,x,DIM));
  // Only the final residual is modified, never frozen base weights or KV cache.
  if(direction>=0){
    if(!(status[0]<=2048.f))return -2;
    float *d=protocol+4*DIM+4+direction*DIM;
    for(int j=0;j<DIM;++j)proj[j]=x[j]+d[j];
    rms(norm,proj,mat(LAYERS*9+1),DIM);
  }else rms(norm,x,mat(LAYERS*9+1),DIM);
  mul(logits,mat(LAYERS*9),norm,VOCAB,DIM);
  float high=-3.402823e38f,second=-3.402823e38f;int winner=-1;
  for(int j=0;j<VOCAB;++j){float z=logits[j];
    if(!(z<3.402823e38f&&z>-3.402823e38f))return -3;
    if(z>high){second=high;high=z;winner=j;}else if(z>second)second=z;}
  status[1]=high-second;status[2]=high;
  return winner;
}
