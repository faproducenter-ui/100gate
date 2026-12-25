/** The pause as a pause on tape: one kept frame of the game that jerks, stops, loses its colour and darkens on the left; then it only drifts, with grain and a rare band of noise.
 * The world is not drawn meanwhile. `look`: how far the dark reaches (0..1 of the width) and how deep it is. */
export type StillLook={reach:number;deep:number;gain:number};
export type Still={draw(seconds:number):void;resize(w:number,h:number):void;dispose():void};
const FS=`precision highp float;varying vec2 u;uniform sampler2D t;uniform float T,calm,bright;uniform vec2 px;uniform vec4 fit;uniform vec3 look;
float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float k=clamp(T/.25,0.,1.),live=1.-calm,ln=floor(u.y*300.),fr=floor(T*24.);
 // the slow drift: two hundredths of the picture, there and back
 float z=1.-.02*(.5-.5*cos(T*.10))*live;vec2 c=vec2(.5+.006*sin(T*.07)*live,.5);vec2 v=(u-c)*z+c;
 // the jerk of the first quarter of a second: lines torn sideways, the picture jumps by a few lines
 float j=(1.-k)*live;v.x+=j*(n(vec2(ln*.045,fr))-.5)*.10*step(.35,n(vec2(ln*.02+7.,fr)));v.y+=j*.035*sin(T*52.);
 // bands: two at the start, later one every seven seconds or so
 float cyc=T/7.3,ci=floor(cyc),q=fract(cyc)*7.3-2.*h(vec2(ci,3.)),ry=1.15-q*.95;float band=ci>0.?smoothstep(.045,.0,abs(u.y-ry))*live:0.;
 band=max(band,j*max(smoothstep(.05,.02,abs(u.y-(.78-k*.35))),smoothstep(.035,.012,abs(u.y-(.30+k*.25)))));
 v.x+=band*(h(vec2(ln,fr))-.45)*.05;v.x+=(h(vec2(ln,fr))-.5)*.0009*live;
 vec2 s=fit.xy+v*fit.zw;float d=fit.z*.0011;vec3 a=texture2D(t,s).rgb,o=vec3(texture2D(t,s+vec2(d,0)).r,a.g,texture2D(t,s-vec2(d,0)).b);
 float y=dot(o,vec3(.3,.59,.11));vec3 g=mix(vec3(y),o,.30)*vec3(.80,.94,.86)*look.z;g=mix(g,g*g*(3.-2.*g),.35);o=mix(o,g,k);
 // darkness: from the left, a little from the corners
 float dk=1.-smoothstep(.10,look.x,u.x+.05*(n(u*3.)-.5));o*=1.-k*look.y*dk;vec2 e=u-.5;o*=1.-k*dot(e,e)*.95;o+=k*vec3(.012,.017,.014)*dk;
 o*=1.-k*.05*step(.5,fract(gl_FragCoord.y*.25));
 float gr=h(gl_FragCoord.xy/max(1.,px.y/1080.)+fract(T*live*7.13)*vec2(91.,57.)*floor(1.+fr*live))-.5;o+=gr*.055*mix(.4,1.,k)*(.6+y);
 float fl=step(.72,h(vec2(floor(gl_FragCoord.x/(px.x/420.)),ln+fr*13.)));o=mix(o,vec3(.62,.66,.60)*fl+o*.55,band*.55);
 gl_FragColor=vec4(o*bright,1);}`;
export function createStill(canvas:HTMLCanvasElement,image:HTMLCanvasElement|HTMLImageElement|ImageBitmap,look:StillLook,opt:{calm:boolean;bright:()=>number}):Still|null{
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});if(!gl)return null;
  const sh=(type:number,src:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(s));gl.attachShader(p,s);return s;};
  const p=gl.createProgram()!;sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0,1);}');sh(gl.FRAGMENT_SHADER,FS);gl.linkProgram(p);gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(p,0,'a');gl.vertexAttribPointer(gl.getAttribLocation(p,'a'),2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]] as const)gl.texParameteri(gl.TEXTURE_2D,k,v);
  const at=(n:string)=>gl.getUniformLocation(p,n),time=at('T'),bright=at('bright'),iw=image.width,ih=image.height;
  gl.uniform1f(at('calm'),opt.calm?1:0);gl.uniform3f(at('look'),look.reach,look.deep,look.gain);
  return {
    draw(s){gl.uniform1f(time,opt.calm?9:s);gl.uniform1f(bright,opt.bright());gl.drawArrays(gl.TRIANGLES,0,3);},
    resize(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);gl.uniform2f(at('px'),w,h);const a=w/h/(iw/ih),x=Math.min(1,a),y=Math.min(1,1/a);gl.uniform4f(at('fit'),(1-x)/2,(1-y)/2,x,y);},
    dispose(){gl.getExtension('WEBGL_lose_context')?.loseContext();},
  };
}
