// Orthographic glass globe and tilted annulus. Both use the same coordinates
// as the SVG ring, with the origin in the middle and +y pointing up.
const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv=position;
  gl_Position=vec4(position,0.,1.);
}`

const fragment = `
precision highp float;
varying vec2 uv;
uniform vec2 tilt;
uniform float time;
uniform float flare;
uniform float pixelSize;

const vec3 white=vec3(1.);
const vec3 ice=vec3(.85,.975,1.);
const vec3 aqua=vec3(.19,.915,.96);
const vec3 blue=vec3(.09,.44,.99);
const vec3 violet=vec3(.47,.46,1.);
float sat(float x) {return clamp(x,0.,1.);}
float gauss(float x) {return exp(-x*x);}
float light(vec2 p,vec2 c,vec2 size){
  vec2 d=(p-c)/size;
  return exp(-dot(d,d));
}
mat2 turn(float a) {
  float s=sin(a),c=cos(a);
  return mat2(c,-s,s,c);
}

// A stack of translucent undulating sheets, seen through a convex lens.
// A sharper line on the upper edge gives each fold a silver lining.
vec3 veil(vec3 base, vec2 p, float h, float phase, vec3 tint){
  float v=p.y-h;
  float f=exp(-abs(v)*4.6);
  float threads=sin(145.*v+phase+p.x*3.)*.5+.5;
  vec3 c=mix(tint,ice,sat(.26+.32*p.x+.27*sin(phase+3.*p.x)));
  vec3 col=mix(base,c,(1.-smoothstep(-.024,.029,v))*(.44+.43*f));
  col=mix(col,white,.27*gauss((v+.05)*14.)+.5*gauss(v*160.));
  col+=threads*.052*f;
  return col;
}

vec3 globe(vec2 n,vec2 q,float t){
  float r=length(n);
  float z=sqrt(max(.0,1.-r*r));
  vec3 normal=vec3(n,z);
  // Refraction increases towards the silhouette.
  vec2 p=q*(.92+.54*pow(1.-z,1.25))+.04*tilt;
  float x=p.x;
  vec3 body=mix(vec3(.29,.65,1.),ice,sat(.6+.68*n.y-.27*n.x));
  body=mix(body,aqua,.72*light(n,vec2(.68,.32),vec2(.66,.51)));
  body+=.14*light(n,vec2(-.3,.4),vec2(.67,.65));
  float wave1=.22+.32*sin(2.44*x+.5+.47*sin(t*.41))+.08*cos(4.2*x-t*.39);
  float wave2=.06-.23*sin(2.97*x+.42+.57*cos(t*.34))-.14*x;
  float wave3=-.31+.18*cos(3.6*x+1.35+.67*sin(t*.39))+.15*x;
  body=veil(body,p,wave1,t*.67,vec3(.10,.68,.99));
  body=veil(body,p,wave2,2.+t*.42,vec3(.12,.32,.95));
  body=veil(body,p,wave3,.9-t*.46,vec3(.15,.80,1.));
  body=mix(body,vec3(.17,.34,.9),.48*light(n,vec2(-.39,-.21),vec2(.53,.52)));
  body=mix(body,vec3(.09,.78,.83),.54*light(n,vec2(.45,-.53),vec2(.45,.44)));
  body=mix(body,violet,.55*light(n,vec2(-.1,-.72),vec2(.64,.3)));
  body+=vec3(.36,.43,.29)*light(n,vec2(.42,-.64),vec2(.35,.25));

  // Softboxes reflected by the polished shell.
  vec3 eye=reflect(vec3(0.,0.,-1.),normal);
  vec2 a=turn(.62)*(n+tilt*.023);
  float left=light(a,vec2(-.12,.752),vec2(.49,.124));
  float softbox=smoothstep(.095,.14,left)*(.52+.27*left);
  softbox*=smoothstep(.58,.8,a.y)*smoothstep(-.72,-.26,a.x)*(1.-smoothstep(.0,.60,a.x));
  float sweep=light(a,vec2(-.2,.66),vec2(.65,.34));
  body=mix(body,white,.4*sweep+.5*softbox);
  float crescent=gauss((a.y-.802+.53*a.x*a.x)*42.)*gauss((a.x+.11)*2.86);
  body+=crescent*vec3(.40,.39,.35);
  body+=.32*pow(sat(dot(eye,normalize(vec3(-.8,.65,.24)))),14.);
  body+=.25*pow(sat(dot(eye,normalize(vec3(.75,-.56,-.53)))),34.);
  body=mix(body,white,.48*light(n,vec2(.23,.12),vec2(.39,.33)));

  // Total internal reflection and thin-film colour at grazing angles.
  float fresnel=pow(1.-z,1.85);
  float gloss=.5+.5*sin(6.*n.x-4.*n.y+.36*t);
  vec3 rim=mix(aqua,vec3(.69,.63,1.),gloss);
  body=mix(body,blue,.50*gauss((r-.912)*33.)*(1.-gloss*.65));
  body=mix(body,rim,.65*gauss((r-.96)*39.));
  body=mix(body,white,sat(fresnel*.75+.91*gauss((r-.987)*123.)));
  body+=vec3(.38,.34,.29)*gauss((r-.87)*54.)*sat(-n.x*.6-n.y);
  body+=.1*flare*gauss((r-.9)*17.);
  return body;
}

void main(){
  vec2 p=uv*vec2(3.4,1.7)-.063*tilt;
  float t=time;
  float aa=pixelSize;
  float radius=1.04+.006*sin(.95*t)+.009*flare;
  float r=length(p);
  float angle=.284+.023*sin(.43*t)+.032*tilt.x;
  float aperture=.262+.02*cos(t*.54)+.04*tilt.y;
  vec2 q=turn(angle)*p;
  vec2 ring=vec2(q.x,q.y/aperture);
  float d=length(ring);
  float R=2.055;
  float W=.238;
  float band=(d-R)/W;
  float depth=ring.y;
  float planet=1.-smoothstep(radius-aa,radius+aa,r);
  vec3 col=vec3(1.);
  float alpha=0.;

  if(planet>0.){
    col=globe(p/radius,q/radius,t);
    float shadow=(q.y+sqrt(max(.01,R*R-q.x*q.x))*aperture+.072);
    col*=1.-.19*gauss(shadow*12.);
    alpha=planet;
  }

  // The far lip is occluded. At the near lip, layers of refracted light
  // and an offset edge give the ring an apparent physical thickness.
  float aaRing=aa*mix(1.,1./aperture,abs(ring.y)/max(d,.001))/W;
  float face=1.-smoothstep(1.-aaRing,1.+aaRing,abs(band));
  float side=(1.-smoothstep(1.,1.+aaRing,abs((length(vec2(q.x,(q.y+.029)/aperture))-R)/W)));
  if((face>0.||side>0.) && (depth<0.||planet<1.)){
    float u=atan(ring.y,ring.x);
    float glint=pow(.5+.5*cos(6.*u+t*.8),7.);
    float shift=.5+.50*sin(3.*u+.65*sin(t*.34)+.25*band);
    vec3 edge=mix(vec3(.24,.43,.96),vec3(.21,.79,.95),shift);
    vec3 ribbon=mix(edge,ice,.43+.27*sin(4.2*band+2.*u));
    ribbon+=.38*gauss((band+.65)*12.);
    ribbon+=.12*gauss((band-.2)*10.);
    ribbon+=.055*cos(band*38.+2.9*u+t*.9);
    ribbon=mix(ribbon,white,.86*smoothstep(.78,1.,abs(band)));
    ribbon+=.41*glint*(1.+.26*flare);
    vec3 film=mix(edge*.84,ribbon,face);
    float visibility=depth<0.?1.:1.-planet;
    float opacity=mix(.82,.95,glint)*max(face,side)*visibility;
    col=mix(col,film,opacity/max(.0001,alpha+opacity*(1.-alpha)));
    alpha+=opacity*(1.-alpha);
  }
  float sparkle=light(q,vec2(.91,-aperture*1.86),vec2(.097,.038));
  col+=sparkle*vec3(.69,.66,.54)*(1.+flare);
  // Dither broad gradients without keeping a noise texture alive.
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  col+=(grain-.5)/118.;
  gl_FragColor=vec4(col,alpha);
}`

export type Glass = {
  draw: (time: number, flare: number, x: number, y: number) => void
  dispose: () => void
}

// The SVG ring and a CSS planet remain functional without WebGL.
export function createGlass(surface: HTMLCanvasElement): Glass | null {
  const gl = surface.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  })
  if (!gl) return null
  const program = gl.createProgram()
  if (!program) return null
  const quad = gl.createBuffer()
  const dispose = () => {
    gl.deleteBuffer(quad)
    gl.deleteProgram(program)
  }
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)
    if (!shader) {
      dispose()
      return null
    }
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      dispose()
      return null
    }
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose()
    return null
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const attr = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(attr)
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0)
  const resolution = gl.getUniformLocation(program, 'pixelSize')
  const timeLoc = gl.getUniformLocation(program, 'time')
  const flareLoc = gl.getUniformLocation(program, 'flare')
  const tiltLoc = gl.getUniformLocation(program, 'tilt')
  return {
    draw(t, flash, x, y) {
      gl.viewport(0, 0, surface.width, surface.height)
      gl.uniform1f(timeLoc, t)
      gl.uniform1f(resolution, 7.2 / surface.width)
      gl.uniform1f(flareLoc, flash)
      gl.uniform2f(tiltLoc, x, y)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose,
  }
}
