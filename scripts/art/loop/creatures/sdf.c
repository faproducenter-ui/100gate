// gcc -O3 -march=native -ffast-math -shared -fPIC -fopenmp sdf.c -o sdf.so -lm
#include <math.h>
#include <string.h>
typedef struct{float a[3],b[3],c[3],r1,r2,k;float m[9];int type,op,mat,pad;float lo[3],hi[3];}P;
static inline float dot(const float*a,const float*b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
static float prim(const P*p,const float*x){
 if(p->type==0){ // round cone
  float ba[3]={p->b[0]-p->a[0],p->b[1]-p->a[1],p->b[2]-p->a[2]},pa[3]={x[0]-p->a[0],x[1]-p->a[1],x[2]-p->a[2]};
  float l2=dot(ba,ba)+1e-12f,t=dot(pa,ba)/l2;t=t<0?0:t>1?1:t;
  float q[3]={pa[0]-ba[0]*t,pa[1]-ba[1]*t,pa[2]-ba[2]*t};return sqrtf(dot(q,q))-(p->r1+(p->r2-p->r1)*t);}
 if(p->type==1){ // ellipsoid, b = radii, m = rows of local axes
  float d[3]={x[0]-p->a[0],x[1]-p->a[1],x[2]-p->a[2]},q[3]={dot(p->m,d),dot(p->m+3,d),dot(p->m+6,d)};
  float u[3]={q[0]/p->b[0],q[1]/p->b[1],q[2]/p->b[2]},w[3]={u[0]/p->b[0],u[1]/p->b[1],u[2]/p->b[2]};
  float k0=sqrtf(dot(u,u)),k1=sqrtf(dot(w,w))+1e-9f;if(k0<1e-4f)return -fminf(p->b[0],fminf(p->b[1],p->b[2]));return k0*(k0-1)/k1;}
 if(p->type==2){ // triangle with thickness
  float ba[3],cb[3],ac[3],pa[3],pb[3],pc[3],n[3];for(int i=0;i<3;i++){ba[i]=p->b[i]-p->a[i];cb[i]=p->c[i]-p->b[i];ac[i]=p->a[i]-p->c[i];pa[i]=x[i]-p->a[i];pb[i]=x[i]-p->b[i];pc[i]=x[i]-p->c[i];}
  n[0]=ba[1]*ac[2]-ba[2]*ac[1];n[1]=ba[2]*ac[0]-ba[0]*ac[2];n[2]=ba[0]*ac[1]-ba[1]*ac[0];
  #define CR(u,v,o) o[0]=u[1]*v[2]-u[2]*v[1];o[1]=u[2]*v[0]-u[0]*v[2];o[2]=u[0]*v[1]-u[1]*v[0];
  float o1[3],o2[3],o3[3];CR(ba,n,o1)CR(cb,n,o2)CR(ac,n,o3)
  float s=(dot(o1,pa)>0?1:-1)+(dot(o2,pb)>0?1:-1)+(dot(o3,pc)>0?1:-1),d;
  #define SG(e,q) ({float t=dot(e,q)/dot(e,e);t=t<0?0:t>1?1:t;float z[3]={e[0]*t-q[0],e[1]*t-q[1],e[2]*t-q[2]};dot(z,z);})
  if(s<2)d=fminf(fminf(SG(ba,pa),SG(cb,pb)),SG(ac,pc));else{float q=dot(n,pa);d=q*q/dot(n,n);}
  return sqrtf(d)-p->r1;}
 // rounded box
 float d[3]={x[0]-p->a[0],x[1]-p->a[1],x[2]-p->a[2]},q[3]={fabsf(dot(p->m,d))-p->b[0]+p->r1,fabsf(dot(p->m+3,d))-p->b[1]+p->r1,fabsf(dot(p->m+6,d))-p->b[2]+p->r1};
 float o=0,i=fmaxf(q[0],fmaxf(q[1],q[2]));for(int j=0;j<3;j++)if(q[j]>0)o+=q[j]*q[j];return sqrtf(o)+(i<0?i:0)-p->r1;}
static inline float smin(float a,float b,float k){float h=k-fabsf(a-b);if(h<0||k<=0)return a<b?a:b;h/=k;return (a<b?a:b)-h*h*k*.25f;}
void eval(const float*x,long n,float*d,const P*ps,int np){
 #pragma omp parallel for schedule(dynamic,4096)
 for(long i=0;i<n;i++){float v=d[i];const float*q=x+3*i;
  float ge=1e9f;const P*gp=0;
  #define FLUSH if(gp){if(ge<1e8f){if(gp->op==0)v=smin(v,ge,gp->k);else v=-smin(-v,ge,gp->k);}gp=0;ge=1e9f;}
  for(int j=0;j<np;j++){const P*p=ps+j;if(gp&&p->pad!=gp->pad)FLUSH
   if(p->pad)gp=p;
   float m=p->k+.012f;if(q[0]<p->lo[0]-m||q[1]<p->lo[1]-m||q[2]<p->lo[2]-m||q[0]>p->hi[0]+m||q[1]>p->hi[1]+m||q[2]>p->hi[2]+m)continue;
   float e=prim(p,q);if(p->pad){if(e<ge)ge=e;continue;}
   if(p->op==0)v=smin(v,e,p->k);else v=-smin(-v,e,p->k);}
  FLUSH
  d[i]=v;}}
void masks(const float*x,long n,float*out,int nm,const P*ps,int np){ // nearest distance to every material
 #pragma omp parallel for schedule(dynamic,4096)
 for(long i=0;i<n;i++){for(int m=0;m<nm;m++)out[i*nm+m]=.05f;
  for(int j=0;j<np;j++){float e=prim(ps+j,x+3*i);e=ps[j].op?fabsf(e):e;float*o=out+i*nm+ps[j].mat;if(e<*o)*o=e;}}}
