// gcc -O3 -march=native -ffast-math -shared -fPIC -fopenmp bakec.c -o libbake.so -lm
#include <math.h>
#include <stdint.h>
// uv raster: face id and barycentrics for every texel (id -1 = empty)
void raster(const float*uv,const int*tri,int nt,int S,int*id,float*bc){
 for(long i=0;i<(long)S*S;i++)id[i]=-1;
 for(int f=0;f<nt;f++){const float*a=uv+2*tri[3*f],*b=uv+2*tri[3*f+1],*c=uv+2*tri[3*f+2];
  float ax=a[0]*S,ay=a[1]*S,bx=b[0]*S,by=b[1]*S,cx=c[0]*S,cy=c[1]*S,A=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(fabsf(A)<1e-9f)continue;
  int x0=floorf(fminf(ax,fminf(bx,cx))-.5f),x1=ceilf(fmaxf(ax,fmaxf(bx,cx))+.5f),y0=floorf(fminf(ay,fminf(by,cy))-.5f),y1=ceilf(fmaxf(ay,fmaxf(by,cy))+.5f);
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>S-1)x1=S-1;if(y1>S-1)y1=S-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f;float w1=((px-ax)*(cy-ay)-(cx-ax)*(py-ay))/A,w2=((bx-ax)*(py-ay)-(px-ax)*(by-ay))/A,w0=1-w1-w2;
   if(w0>=-1e-4f&&w1>=-1e-4f&&w2>=-1e-4f){long i=(long)y*S+x;id[i]=f;bc[3*i]=w0;bc[3*i+1]=w1;bc[3*i+2]=w2;}}}}
static inline uint32_t hs(int x,int y,int z,int s){uint32_t h=x*374761393u+y*668265263u+z*2147483647u+s*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;return h^(h>>13);}
static inline float gd(uint32_t h,float x,float y,float z){h&=15;float u=h<8?x:y,v=h<4?y:(h==12||h==14?x:z);return ((h&1)?-u:u)+((h&2)?-v:v);}
static float gn(float x,float y,float z,int s){int X=floorf(x),Y=floorf(y),Z=floorf(z);x-=X;y-=Y;z-=Z;float u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10);
 #define G(i,j,k) gd(hs(X+i,Y+j,Z+k,s),x-i,y-j,z-k)
 float a=G(0,0,0)+u*(G(1,0,0)-G(0,0,0)),b=G(0,1,0)+u*(G(1,1,0)-G(0,1,0)),c=G(0,0,1)+u*(G(1,0,1)-G(0,0,1)),d=G(0,1,1)+u*(G(1,1,1)-G(0,1,1));a+=v*(b-a);c+=v*(d-c);return a+w*(c-a);}
// kind 0 fbm, 1 ridged, 2 billow ; f = frequency per axis is applied by the caller
void noise(const float*x,long n,float f,int oct,int kind,int seed,float*o){
 #pragma omp parallel for schedule(static)
 for(long i=0;i<n;i++){float s=0,a=1,q=f,t=0;for(int k=0;k<oct;k++){float v=gn(x[3*i]*q,x[3*i+1]*q,x[3*i+2]*q,seed+k*17);if(kind==1)v=1-fabsf(v)*2;else if(kind==2)v=fabsf(v)*2-.5f;s+=a*v;t+=a;a*=.5f;q*=2.03f;}o[i]=s/t;}}
// worley: distance to nearest and second nearest feature point
void worley(const float*x,long n,float f,int seed,float*o){
 #pragma omp parallel for schedule(static)
 for(long i=0;i<n;i++){float p[3]={x[3*i]*f,x[3*i+1]*f,x[3*i+2]*f};int c[3]={floorf(p[0]),floorf(p[1]),floorf(p[2])};float a=9,b=9;
  for(int X=-1;X<2;X++)for(int Y=-1;Y<2;Y++)for(int Z=-1;Z<2;Z++){uint32_t h=hs(c[0]+X,c[1]+Y,c[2]+Z,seed);float d0=c[0]+X+(h&1023)/1023.f-p[0],d1=c[1]+Y+((h>>10)&1023)/1023.f-p[1],d2=c[2]+Z+((h>>20)&1023)/1023.f-p[2],d=d0*d0+d1*d1+d2*d2;if(d<a){b=a;a=d;}else if(d<b)b=d;}
  o[2*i]=sqrtf(a);o[2*i+1]=sqrtf(b);}}
