// Finishing pass over the drawn frame: soft glow round bright things, gentle diffusion, a little contrast and a vignette.
import * as THREE from 'three';
const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 u; ' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const BLUR = 'uniform sampler2D map; uniform vec2 d; void main(){ vec3 c=texture2D(map,u).rgb*.227; c+=(texture2D(map,u+d*1.385).rgb+texture2D(map,u-d*1.385).rgb)*.316; c+=(texture2D(map,u+d*3.231).rgb+texture2D(map,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }';

export class Post {
  constructor(r) {
    this.r = r; this.size = new THREE.Vector2(); this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const v = (value) => ({ value });
    this.down = pass('uniform sampler2D map; uniform vec2 d; void main(){ vec3 c=vec3(0.),m=c; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); vec3 s=texture2D(map,u+o*d).rgb; float l=max(s.r,max(s.g,s.b)),t=l-min(s.r,min(s.g,s.b)); c+=s*smoothstep(.8,1.,l)*(.3+.7*t); m+=s; } gl_FragColor=vec4(c*.25+m*.018,1.); }', { map: v(null), d: v(new THREE.Vector2()) });
    this.blur = pass(BLUR, { map: v(null), d: v(new THREE.Vector2()) });
    this.mix = pass(`uniform sampler2D map,a,b; uniform float k,vig; void main(){ vec3 c=texture2D(map,u).rgb; vec3 g=(texture2D(a,u).rgb*.55+texture2D(b,u).rgb*.75)*k; c=1.-(1.-c)*(1.-min(g,vec3(1.)));
      float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.05); c=mix(c,c*c*(3.-2.*c),.14); vec2 q=u-.5; c*=1.-vig*smoothstep(.22,.62,dot(q,q)*1.5); gl_FragColor=vec4(c,1.); }`, { map: v(null), a: v(null), b: v(null), k: v(0.6), vig: v(0.11) });
  }
  fit() {
    const s = this.r.getDrawingBufferSize(this.size); if (this.w === s.x && this.h === s.y) return; this.w = s.x; this.h = s.y; this.dispose();
    this.shot = new THREE.FramebufferTexture(s.x, s.y); this.shot.minFilter = this.shot.magFilter = THREE.LinearFilter;
    const rt = (k) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(s.x / k)), Math.max(2, Math.round(s.y / k)), { depthBuffer: false }); this.A = [rt(4), rt(4)]; this.B = [rt(14), rt(14)];
  }
  dispose() { this.shot?.dispose(); for (const t of [...(this.A || []), ...(this.B || [])]) t.dispose(); }
  draw(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  soften([p, q]) { const U = this.blur.uniforms; for (const [f, t, x, y] of [[p, q, 1, 0], [q, p, 0, 1]]) { U.map.value = f.texture; U.d.value.set(x / f.width, y / f.height); this.draw(this.blur, t); } }
  run(k) {
    this.fit(); const r = this.r, U = this.mix.uniforms; r.copyFramebufferToTexture(this.shot);
    this.down.uniforms.map.value = this.shot; this.down.uniforms.d.value.set(1 / this.w, 1 / this.h); this.draw(this.down, this.A[0]); this.soften(this.A);
    this.blur.uniforms.map.value = this.A[0].texture; this.blur.uniforms.d.value.set(1 / this.A[0].width, 1 / this.A[0].height); this.draw(this.blur, this.B[0]); this.soften(this.B); this.soften(this.B);
    U.map.value = this.shot; U.a.value = this.A[0].texture; U.b.value = this.B[0].texture; U.k.value = k; this.draw(this.mix, null);
  }
}
