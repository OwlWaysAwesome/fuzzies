// Fuzzies. Bake the fur's light field once. Recolor and animate it in the browser.
// clang++ -I/opt/homebrew/include -L/opt/homebrew/lib -O3 -std=c++17 scripts/groom.cpp -lwebp -o /tmp/groom && /tmp/groom
#include <cmath>
#include <algorithm>
#include <random>
#include <vector>
#include <cstdio>
#include <webp/encode.h>
using namespace std;
const int SS=3;
int N, W;
float S;
static mt19937 rng(1324);
float rnd(){return rng()/4294967296.f;}
float rr(){return 2*rnd()-1;}
struct V{
  float x,y,z;
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float a)const{return{x*a,y*a,z*a};}
  float dot(V a){return x*a.x+y*a.y+z*a.z;}
  V norm(){return *this*(1/sqrt(dot(*this)+.000001f));}
};
V random3(){return V{rr(),rr(),rr()};}
struct Pixel{float z=-5, light=0;};
vector<Pixel> depth;
void line(V a,V b,float radius,float l){
  V v=b-a;
  int n=1+int(max(abs(v.x),abs(v.y))*1.1f);
  for(int i=1;i<=n;i++){
    V q=a+v*(float(i)/n);
    for(int y=max(0,int(q.y-radius));y<=min(W-1,int(q.y+radius));y++)
    for(int x=max(0,int(q.x-radius));x<=min(W-1,int(q.x+radius));x++){
      float d=(x-q.x)*(x-q.x)+(y-q.y)*(y-q.y);
      if(d>radius*radius)continue;
      auto &p=depth[y*W+x];
      if(q.z>p.z)p={q.z,l-.035f*d/(radius*radius)};
    }
  }
}
float flow(V a){
  return .5f*sinf(a.x*4+cosf(a.y*3+a.z))+.35f*sinf(a.y*6+a.z*2+cosf(a.x*5))+.15f*cosf(a.z*10+a.y*2-a.x*4);
}
V project(V p){return {W*.5f+S*p.x*(1+.075f*p.y),W*.5f+S*p.y*.96f,p.z*S};}
// Short velvet radiates around each cushion. The four ellipsoids share the
// depth buffer so individual fibers interleave where the digits meet.
void paw(V key){
  for(int digit=-2;digit<=1;digit++){
    bool toe=digit!=-2;
    V center=toe?V{.539f*digit,digit?-.35f:-.553f,.188f}:V{0,.218f,0};
    V radii=toe?V{.395f,.45f,.385f}:V{.916f,.724f,.631f};
    float tilt=toe?.485f*digit:0,co=cosf(tilt),si=sinf(tilt);
    auto rotate=[&](V p){return V{co*p.x-si*p.y,si*p.x+co*p.y,p.z};};
    for(int j=0;j<(toe?1650:4800);j++){
      float z=1-1.31f*rnd(),r=sqrtf(1-z*z),a=rnd()*6.283f;
      V root{r*cosf(a),r*sinf(a),z};
      float twist=flow(root*3.4f);
      float tint=.048f*rr()+.026f*twist;
      for(int i=0;i<27;i++){
        V n=(root+random3()*.054f).norm();
        V normal=rotate(V{n.x/radii.x,n.y/radii.y,n.z/radii.z}.norm());
        V surface=center+rotate(V{n.x*radii.x,n.y*radii.y,n.z*radii.z});
        V brush=rotate(V{n.x+.27f*twist,n.y+.23f,0})+random3()*.16f;
        bool stray=rnd()<.025f;
        float length=.067f+rr()*.017f+twist*.007f+(stray?.038f:0);
        float shade=.436f+.336f*normal.dot(key)+.081f*powf(1-abs(normal.z),3)
          +.065f*rr()+tint-.12f*max(0.f,-n.y)*(toe?0.f:1.f);
        float radius=.86f+.23f*rr();
        V curl=random3()*.006f;
        V last=project(surface);
        for(int t=1;t<=7;t++){
          float u=t/7.f;
          V hair=surface+normal*(length*u*.55f)+brush*(length*u*u*.92f)+curl*sinf(u*5);
          V end=project(hair);
          line(last,end,radius*(1-.71f*u*u*u),shade+.185f*(u-.62f));
          last=end;
        }
      }
    }
  }
}
// Use 1 for long tufts, 2 for pointed tufts or 3 for the glass paw.
int main(int argc,char **argv){
 int cut=argc>1?atoi(argv[1]):0;
 N=cut==3?576:1152;
 W=N*SS;
 S=W/2.48f;
 depth.resize(W*W);
 const V key=V{-.45f,-.72f,.58f}.norm();
 if(cut==3) paw(key);
 else for(int j=0;j<10600;j++){
    float z=rnd()*1.55f-.55f,r=sqrt(1-z*z),a=rnd()*6.283f;
    bool tuft=cut && j>=3700;
    if(tuft){
      int count=cut==1?1040:138, id=(j-3700)%count;
      z=(id+.5f)*1.32f/count-.32f; r=sqrt(1-z*z);
      a=2.39996323f*id;
    }
    V root{r*cosf(a),r*sinf(a),z};
    float wave=flow(root*1.4f), twist=flow(root*3.3f);
    V bend{.58f*wave+.32f*twist+.14f, .4f+.32f*flow(root*2.7f+V{5,11,3}),0};
    bend=bend+random3()*.22f;
    bend=bend-root*bend.dot(root);
    float len=.246f+.033f*rr()+.044f*twist+.012f*wave;
    if(cut&&!tuft)len=.114f+.015f*rr();
    if(tuft) {
      len=(cut==1?.242f:.34f)+.038f*twist+.024f*rr();
      if(cut==1) {
        bend=V{.86f*wave+.32f*twist,.89f+.4f*twist,0};
        bend=bend-root*bend.dot(root);
      }else bend=V{.15f*wave,-.24f+.17f*twist,0};
    }
    float group=.048f*rr()+.036f*wave;
    for(int i=0;i<34;i++){
      V n=(root+random3()*(tuft?(cut==1?.1f:.18f):.047f)).norm();
      V dir=bend+random3()*(tuft?.043f:.094f);
      float f=rr();
      bool stray=rnd()<.024f;
      float h=len+f*.024f+(stray?.084f:0);
      float rad=(1.12f+.38f*rr())*(stray?.72f:1);
      float shine=.062f*rr()+group+(stray?.10f:0);
      V frizz=random3()*(stray?.024f:.009f);
      float freq=4+6*rnd();
      if(tuft){ h-=sqrtf(max(0.f,2.f-2.f*root.dot(n)))*.29f; if(stray)h-=.06f; }
      V last=project(n*.807f);
      for(int s=1;s<=10;s++){
        float t=s*.1f;
        V p=n*(.807f+h*t)+dir*(t*t*.265f)+frizz*(sinf(t*freq)*t)+(root-n)*((tuft?1.08f:.91f)*t);
        if(tuft&&cut==1)p=p+V{.07f*sinf(t*5+wave*10)*t,.025f*t,0};
        V q=project(p);
        V normal=p.norm();
        float rim=powf(1-abs(normal.z),3);
        float l=.43f+.326f*normal.dot(key)+.175f*rim+shine+.27f*(t-.75f)+.044f*sinf(freq*t+twist*4);
        line(last,q,rad*(1-.72f*t*t*t),l);
        last=q;
      }
    }
 }
 // Horizon occlusion at multiple radii in strand space.
 vector<unsigned char> rgba(N*N*4,0);
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){
   float light=0,alpha=0;
   for(int j=0;j<SS;j++)for(int i=0;i<SS;i++){
     int X=x*SS+i,Y=y*SS+j;
     auto p=depth[Y*W+X];if(p.z==-5)continue;
     float shadow=0;
     for(int k=0;k<16;k++){
       float d=3+(k%4)*6+(k%3)*9;
       float theta=k*2.4f;
       int u=X+d*cosf(theta)-.35f*d,v=Y+d*sinf(theta)-.6f*d;
       if(u>=0&&u<W&&v>=0&&v<W)
         shadow+=clamp((depth[v*W+u].z-p.z)/d,0.f,1.f);
     }
     light+=clamp(p.light-.021f*shadow+.055f,0.f,1.f);
     alpha++;
   }
   if(cut==3 && alpha<SS*SS){
     // The short pile exposes the soft undercoat between individual strands.
     float v=(y-N*.5f)*2.48f/(N*.96f),u=(x-N*.5f)*2.48f/(N*(1+.075f*v));
     if(hypotf(u/.91f,(v-.218f)/.72f)<1 || hypotf(u/.39f,(v+.553f)/.44f)<1 ||
         hypotf((abs(u)-.539f)/.387f,(v+.35f)/.413f)<1){
       light+=(SS*SS-alpha)*(.365f-.095f*u-.154f*v);
       alpha=SS*SS;
     }
   }else if(cut!=3 && hypot(x-N*.5f,y-N*.5f)<N*.355f){ light+=(SS*SS-alpha)*.26f;alpha=SS*SS;}
   if(!alpha)continue;
   int idx=(y*N+x)*4;
   rgba[idx]=rgba[idx+1]=rgba[idx+2]=round(255*light/alpha);
   rgba[idx+3]=round(255*alpha/(SS*SS));
 }
 uint8_t* image=nullptr;
 size_t size=WebPEncodeRGBA(rgba.data(),N,N,N*4,92,&image);
 FILE* file=fopen(cut==1?"media/shaggy.webp":cut==2?"media/spiky.webp":cut==3?"media/paw.webp":"media/groom.webp","wb");
 fwrite(image,1,size,file);fclose(file);WebPFree(image);
}
