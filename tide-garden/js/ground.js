/* The sand's memory (height, glow, wetness, drying foam) and the surfaces drawn from it: sand and sea. */
(function () {
  'use strict';
  const { WORLD, N } = TG, T = THREE;
  const PX = 56;                                   // sand detail: dots per world unit
  const NOISE = `
    float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;
  /* x: how far the sea reaches up the beach here (world units), y: how fast it is moving */
  const SHORE = `
    uniform highp sampler2D uEdge; uniform float uTime;
    vec2 shore(float x){ float u=clamp(x/${WORLD.w.toFixed(1)}+.5,0.,1.)*${(N - 1).toFixed(1)}; float i=floor(u);
      vec2 e=mix(texelFetch(uEdge,ivec2(int(i),0),0).rg,texelFetch(uEdge,ivec2(min(int(i)+1,${N - 1}),0),0).rg,u-i);
      e.x+=(noise(vec2(x*.9,uTime*.17))-.5)*.34; return e; }`;
  const FULL = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy*2.,0.,1.); }';

  class Ground {
    constructor(renderer) {
      this.r = renderer; this.w = Math.round(WORLD.w * PX); this.h = Math.round(WORLD.d * PX);
      /* wetness is soft anyway, so it only needs half the detail */
      const make = (k = 1) => new T.WebGLRenderTarget(Math.round(this.w * k), Math.round(this.h * k), { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
      this.sand = [make(), make()]; this.wet = [make(.5), make(.5)];
      this.edgeData = new Float32Array(N * 4); this.edge = new T.DataTexture(this.edgeData, N, 1, T.RGBAFormat, T.FloatType);
      this.edge.minFilter = this.edge.magFilter = T.NearestFilter; this.edge.needsUpdate = true;
      this.u = { uSand: { value: null }, uWet: { value: null }, uEdge: { value: this.edge }, uTime: { value: 0 }, uDt: { value: 0.016 } };
      this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(1, 1)); this.quad.frustumCulled = false; this.stage = new T.Scene(); this.stage.add(this.quad);
      const pass = body => new T.ShaderMaterial({ uniforms: this.u, vertexShader: FULL, depthTest: false, depthWrite: false, toneMapped: false,
        fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D uSand,uWet; uniform float uDt; ${NOISE} ${SHORE}
          const vec2 SIZE=vec2(${this.w}.,${this.h}.); void main(){ vec2 w=vec2((vUv.x-.5)*${WORLD.w.toFixed(1)},vUv.y*${WORLD.d.toFixed(1)}); vec2 e=shore(w.x); float d=e.x-w.y; float under=smoothstep(-.02,.1,d); ${body} }` });
      /* under water the grooves soften, then fade */
      this.sandPass = pass(`vec4 s=texture2D(uSand,vUv); vec2 t=1./SIZE; s.g=max(s.g-uDt*.07,0.); if(under<.001){ gl_FragColor=s; return; }
        float avg=.25*(texture2D(uSand,vUv+vec2(t.x,0.)).r+texture2D(uSand,vUv-vec2(t.x,0.)).r+texture2D(uSand,vUv+vec2(0.,t.y)).r+texture2D(uSand,vUv-vec2(0.,t.y)).r);
        s.r=mix(s.r,avg,under*min(1.,uDt*7.)); s.r*=1.-under*min(.5,uDt*(.5+.16*abs(e.y)+3.*smoothstep(10.,16.5,w.y)));  /* only the quick tip of a big wave gets up by the palace, so it has to wash faster there */ s.g=max(s.g-uDt*.3,0.); gl_FragColor=s;`);
      this.wetPass = pass(`vec4 s=texture2D(uWet,vUv); float line=(1.-smoothstep(.02,.12,abs(d)))*step(e.y,-.12);
        /* the lacy foam line is the costly part, and it's only ever needed right at the edge */
        if(line>.001) line*=(1.-smoothstep(0.,.08,abs(fbm(w*1.9)-.48)))*(.4+.6*noise(w*19.));
        s.r=max(s.r-uDt/15.,under); s.g=max(max(s.g-uDt*.26,0.)*(1.-under),line); gl_FragColor=s;`);
      this.makeStamps(); this.bind();
      this.wipe();
    }
    wipe() { const r = this.r; for (const t of [...this.sand, ...this.wet]) { r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); } r.setRenderTarget(null); this.count = 0; }
    bind() { this.u.uSand.value = this.sand[0].texture; this.u.uWet.value = this.wet[0].texture; }

    /* Rake strokes and rings are queued, then drawn on to the sand together */
    makeStamps() {
      const MAX = this.max = 512, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      this.attrs = ['aA', 'aB', 'aC'].map(n => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; });
      this.count = 0; this.stampGeo = g;
      const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, toneMapped: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
        vertexShader: `attribute vec4 aA,aB,aC; varying vec2 p; flat varying vec4 A,B,C; void main(){ A=aA; B=aB; C=aC; float pad=(aC.x>.5?aA.z:aB.z*1.1)+.06;
          vec2 b=aC.x>.5?aA.xy:aA.zw; vec2 lo=min(aA.xy,b)-pad, hi=max(aA.xy,b)+pad; p=mix(lo,hi,position.xy); gl_Position=vec4(p.x/${(WORLD.w / 2).toFixed(1)},p.y/${(WORLD.d / 2).toFixed(1)}-1.,0.,1.); }`,
        fragmentShader: `precision highp float; varying vec2 p; flat varying vec4 A,B,C; const float AA=1.6/${PX}.;
          void main(){ float h,m; float amp=C.y;
            if(C.x>.5){ float r=distance(p,A.xy); m=smoothstep(A.w-AA*2.,A.w,r)*(1.-smoothstep(A.z-AA*2.,A.z,r)); h=-amp*cos((r-A.w)/C.z*6.28318); }
            else { vec2 q=p-A.xy, v=A.zw-A.xy; float len=length(v); vec2 d=v/len,n=vec2(-d.y,d.x); float al=dot(q,d),ac=dot(q,n); bool wedge=al<0.&&dot(q,B.xy)>=-.01;
              if(wedge) ac=sign(ac)*length(q); else if(al<-.01||al>len+.01) discard; float s=ac/B.z,t=abs(s);
              if(B.w>1.) { h=amp*cos(s*3.14159*B.w); m=1.-smoothstep(1.,1.+AA/B.z,t); } else { h=amp*(-1.5*exp(-s*s*9.)+.75*exp(-pow((t-.72)*5.,2.))); m=1.-smoothstep(.85,1.05,t); } }
            gl_FragColor=vec4(h,C.w,0.,m); }` });
      const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; this.stampStage = new T.Scene(); this.stampStage.add(mesh);
    }
    put(a, b, c) { if (this.count >= this.max) this.flush(); const i = this.count++ * 4; this.attrs[0].array.set(a, i); this.attrs[1].array.set(b, i); this.attrs[2].array.set(c, i); }
    /* Positions here are x across, and y up the beach from the viewer's side */
    stroke(ax, ay, bx, by, dx, dy, half, tines, amp = 1, glow = 1) { this.put([ax, ay, bx, by], [dx, dy, half, tines], [0, amp, 1, glow]); }
    ring(x, y, outer, inner, gap, glow = 1) { this.put([x, y, outer, inner], [0, 0, 1, 1], [1, 1, gap, glow]); }
    flush() {
      if (!this.count) return; for (const a of this.attrs) a.needsUpdate = true; this.stampGeo.instanceCount = this.count;
      const auto = this.r.autoClear; this.r.autoClear = false; this.r.setRenderTarget(this.sand[0]); this.r.render(this.stampStage, this.cam); this.r.setRenderTarget(null); this.r.autoClear = auto; this.count = 0;
    }
    step(dt, t, shore) {
      for (let i = 0; i < N; i++) { this.edgeData[i * 4] = shore.reach[i]; this.edgeData[i * 4 + 1] = shore.vel[i]; } this.edge.needsUpdate = true;
      const w = shore.whirl; this.seaUniforms.uWhirl.value.set(w.x, w.z, w.power * w.way, w.angle);
      this.u.uTime.value = t; this.u.uDt.value = dt; this.flush();
      for (const [list, mat] of [[this.sand, this.sandPass], [this.wet, this.wetPass]]) { this.quad.material = mat; this.r.setRenderTarget(list[1]); this.r.render(this.stage, this.cam); list.reverse(); }
      this.r.setRenderTarget(null); this.bind();
    }

    /* Sand: a normal three.js material, so it takes shadows, with the grooves and wetness added */
    sandMesh(look) {
      const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, envMapIntensity: 0.25 });
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u, look);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW; uniform sampler2D uSand,uWet; uniform vec3 uSandCol,uSandDeep,uGlow,uFoam,uDeep; uniform float uNight,uPond; uniform vec3 uPools[4]; ${NOISE} ${SHORE}
          vec2 tuv; float inside; vec4 wetS; float hC;
          float hAt(vec2 o){ return texture2D(uSand,tuv+o).r*inside; }`)
          .replace('#include <color_fragment>', `
            tuv=vec2(vW.x/${WORLD.w.toFixed(1)}+.5,(${(WORLD.d / 2).toFixed(1)}-vW.z)/${WORLD.d.toFixed(1)}); vec2 ed=min(tuv,1.-tuv)*vec2(${WORLD.w.toFixed(1)},${WORLD.d.toFixed(1)}); inside=smoothstep(0.,.5,min(ed.x,ed.y));
            vec4 sS=texture2D(uSand,tuv); hC=sS.r*inside; wetS=texture2D(uWet,tuv)*inside; vec2 sh=shore(vW.x); float dry=(${(WORLD.d / 2).toFixed(1)}-vW.z)-sh.x;
            float grain=hash(floor(vW.xz*70.)), mott=fbm(vW.xz*.7)-.5;
            vec3 sc=mix(uSandDeep,uSandCol,clamp(.72+.34*hC,0.,1.15));
            /* at the lily pond the sand is paper: flat parts stay pale, and grooves fill with ink, thinner where the brush ran dry */
            if(uPond>.5) sc=mix(uSandCol,uSandDeep,smoothstep(-.12,-.95,hC)*clamp(.5+.9*fbm(vW.xz*vec2(2.1,2.9)),0.,.95));
            sc*=.94+.10*grain+.14*mott;
            sc=mix(sc,sc*sc*.55+sc*.26,wetS.r*.75); sc=mix(sc,uFoam,wetS.g*.55); sc*=1.-.25*(1.-smoothstep(0.,.5,dry))*step(0.,dry);
            /* the pond's water is clear enough to see fish in, so its bed has to be dark */
            sc=mix(sc,uDeep*.8,uPond*smoothstep(-.1,-1.6,dry));
            diffuseColor.rgb=sc;`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.96,.2,wetS.r*.9);')
          .replace('#include <normal_fragment_maps>', `
            vec2 tx=vec2(1./${this.w}.,1./${this.h}.); float gx=hAt(vec2(tx.x,0.))-hAt(vec2(-tx.x,0.)), gy=hAt(vec2(0.,tx.y))-hAt(vec2(0.,-tx.y));
            vec2 rough=(vec2(grain,hash(floor(vW.xz*70.)+31.))-.5)*.26*(1.-.6*wetS.r)+(vec2(noise(vW.xz*11.),noise(vW.xz*11.+40.))-.5)*.12;
            vec3 nW=normalize(vec3(-gx*1.35+rough.x,1.,gy*1.35+rough.y)); normal=normalize((viewMatrix*vec4(nW,0.)).xyz);`)
          .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=uGlow*uNight*(sS.g*inside*(.05+.5*smoothstep(-.1,-1.,hC))+wetS.g*.35);
            /* each lantern warms the sand round it */
            float warm=0.; for(int i=0;i<4;i++){ vec2 q=vW.xz-uPools[i].xy; warm+=uPools[i].z*exp(-dot(q,q)*.2); } totalEmissiveRadiance+=sc*vec3(1.,.6,.26)*warm*(1.-.4*wetS.r);
            totalEmissiveRadiance+=step(.9975,hash(floor(vW.xz*58.)+9.))*(1.-wetS.r)*.35*(.5+.5*sin(uTime*1.4+grain*40.))*uFoam;`);
      };
      const mesh = new T.Mesh(new T.PlaneGeometry(110, 66).rotateX(-Math.PI / 2), m); mesh.position.z = -2; mesh.receiveShadow = true; return mesh;
    }

    /* Sea: a soft sheet whose front edge is the shoreline itself, so the lip is always crisp */
    seaMesh(look, ripple) {
      const NX = 220, NS = 72, pos = [], idx = [];
      for (let j = 0; j <= NS; j++) for (let i = 0; i <= NX; i++) pos.push((i / NX - 0.5) * 66, 0, 30 * Math.pow(j / NS, 2));
      for (let j = 0; j < NS; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      this.seaUniforms = { ...this.u, ...look, uRipple: { value: ripple }, uWhirl: { value: new T.Vector4() } };   // uWhirl: middle x and z, strength (its sign is the way it turns), angle
      const m = new T.ShaderMaterial({ uniforms: this.seaUniforms, transparent: true, side: T.DoubleSide,
        vertexShader: `uniform sampler2D uRipple; uniform vec4 uWhirl; varying vec3 vP,vN; varying float vS,vV; ${NOISE} ${SHORE}
          vec3 at(float x,float s){ vec2 e=shore(x); float z=${(WORLD.d / 2).toFixed(1)}-e.x+s;
            float lip=.30*(1.-exp(-s*3.4)), calm=1.-exp(-s*.8), y=.02+lip;
            y+=calm*(.085*sin(s*1.15-uTime*1.05+x*.22+sin(x*.35)*1.2)+.05*sin(s*2.1-uTime*1.5-x*.5));
            y+=clamp(e.y*.11,-.12,.85)*exp(-pow((s-.75)/.75,2.))*.9;
            vec2 ru=vec2(x/${WORLD.w.toFixed(1)}+.5,(${(WORLD.d / 2).toFixed(1)}-z)/${WORLD.d.toFixed(1)}+.35); y+=texture2D(uRipple,ru).r*.34*calm;
            /* a whirlpool: a raised ring round a hollow (only a shallow one, because the sand is just below) */
            float wp=abs(uWhirl.z), wr=distance(vec2(x,z),uWhirl.xy); y*=1.-.9*wp*exp(-wr*wr*.8); y+=wp*.42*exp(-pow((wr-1.9)/.8,2.)); return vec3(x,y,z); }
          void main(){ float x=position.x,s=position.z; vec3 p=at(x,s),a=at(x+.12,s)-p,b=at(x,s+.08)-p; vN=normalize(cross(b,a)); vP=p; vS=s; vV=shore(x).y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform vec4 uWhirl; uniform vec3 uShallow,uDeep,uFoam,uGlow,uSunCol,uSunDir,uAmb; uniform float uNight,uPond; varying vec3 vP,vN; varying float vS,vV; ${NOISE} ${SHORE}
          void main(){ vec2 w=vec2(vP.x,vS); float t=uTime;
            vec2 wob=vec2(noise(w*2.3+vec2(t*.3,t*.2)),noise(w*2.3+vec2(30.-t*.25,t*.3)))-.5; vec3 n=normalize(vN+vec3(wob.x*.5,0.,wob.y*.5));
            /* combed wool: strands that follow the shore */
            float warp=fbm(vec2(w.x*.42,w.y*.55)+vec2(t*.05,0.)); float comb=sin((w.y*2.1+warp*7.5+.4*sin(w.x*.6+t*.25))*2.1);
            float fine=noise(vec2(w.x*3.+warp*9.,(w.y+warp*2.6)*21.));
            vec3 c=mix(uShallow,uDeep,smoothstep(.1,4.6,vS+warp*1.6-.8)); c*=.90+.16*fine+.07*comb;
            float streak=smoothstep(.80,.99,comb+.28*(fine-.5))*smoothstep(7.,1.,vS)*smoothstep(.25,.8,vS);
            vec2 wq=vP.xz-uWhirl.xy; float wp=abs(uWhirl.z), wr=length(wq), arms=sin(3.*(atan(wq.y,wq.x)-uWhirl.w+sign(uWhirl.z)*1.7*log(wr+.12)))+.7*(fine-.5);
            arms=smoothstep(.35,.95,arms)*smoothstep(.3,.75,wr)*smoothstep(4.4,1.2,wr)*wp; c=mix(c,uDeep*.5,.85*wp*exp(-wr*wr*.75)); streak=max(streak*(1.-wp*smoothstep(4.,1.8,wr)),arms);
            c=mix(c,uFoam,streak*(.38+.3*clamp(abs(vV)*.4,0.,1.)));
            float dif=clamp(dot(n,uSunDir)*.62+.42,0.,1.); vec3 v=normalize(cameraPosition-vP), h=normalize(v+uSunDir);
            vec3 col=c*(uAmb+uSunCol*dif); col+=uSunCol*pow(clamp(dot(n,h),0.,1.),46.)*.22; col+=uShallow*pow(1.-clamp(dot(n,v),0.,1.),3.)*.18*(uAmb+.3);
            float lip=1.-smoothstep(0.,.3,vS); col=mix(col,uFoam*(uAmb+uSunCol*.62),lip*.75);
            /* warm light turns muddy on the pond's dark water, so there the ripples are moonlit silver, and fainter */
            col+=mix(uGlow,vec3(.34,.5,.56),uPond)*uNight*(lip*.55+streak*.55*(1.-.45*uPond)+.16*exp(-vS*1.2));
            float al=smoothstep(0.,.07,vS)*mix(.62,.985,1.-exp(-vS*1.5)); al*=1.-uPond*.5*smoothstep(.5,1.4,vS)*(1.-streak); gl_FragColor=vec4(col,al); }` });
      const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; return mesh;
    }
  }

  /* Ripples from stirring: a tiny pond that remembers two moments of water */
  class Ripples {
    /* w, h: how finely it remembers. near, tall, wide: the stretch of water it covers. ratio: tall / wide, so pokes are round.
       keep: how slowly rings fade. batch: pokes per small step (the koi pond needs lots, for rain). */
    constructor(renderer, { w = 330, h = 284, wide = WORLD.w, tall = WORLD.d, near = WORLD.d / 2 + .35 * WORLD.d, ratio = .86, keep = .985, batch = 1 } = {}) {
      this.r = renderer; const make = () => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false });
      this.t = [make(), make()]; this.pokes = []; this.out = { value: null }; Object.assign(this, { wide, tall, near, batch });
      this.u = { uPrev: { value: null }, uPoke: { value: Array.from({ length: batch }, () => new T.Vector4(9, 9, 0, 0.03)) } };
      this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new T.Scene();
      const q = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: this.u, vertexShader: FULL, depthTest: false, depthWrite: false, toneMapped: false,
        fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D uPrev; uniform vec4 uPoke[${batch}]; void main(){ vec2 t=1./vec2(${w}.,${h}.); vec4 s=texture2D(uPrev,vUv);
          float a=texture2D(uPrev,vUv+vec2(t.x,0.)).r+texture2D(uPrev,vUv-vec2(t.x,0.)).r+texture2D(uPrev,vUv+vec2(0.,t.y)).r+texture2D(uPrev,vUv-vec2(0.,t.y)).r;
          float n=(s.r*2.-s.g+(a-4.*s.r)*.22)*${keep}; for(int i=0;i<${batch};i++){ vec2 d=(vUv-uPoke[i].xy)*vec2(1.,${ratio}); n+=uPoke[i].z*exp(-dot(d,d)/(uPoke[i].w*uPoke[i].w)); } gl_FragColor=vec4(clamp(n,-1.5,1.5),s.r,0.,1.); }` }));
      q.frustumCulled = false; this.scene.add(q); for (const t of this.t) { renderer.setRenderTarget(t); renderer.clear(); } renderer.setRenderTarget(null); this.out.value = this.t[0].texture;
    }
    poke(x, z, force, size = 0.03) { if (this.pokes.length < 6 * this.batch) this.pokes.push([x / this.wide + 0.5, (this.near - z) / this.tall, force, size]); }
    /* a steady 120 small steps a second, so ripples move the same on every screen */
    step(dt) {
      this.owed = Math.min(3, (this.owed || 0) + dt * 120); for (; this.owed >= 1; this.owed--) { for (const v of this.u.uPoke.value) v.set(...(this.pokes.shift() || [9, 9, 0, 0.03])); this.u.uPrev.value = this.t[0].texture; this.r.setRenderTarget(this.t[1]); this.r.render(this.scene, this.cam); this.t.reverse(); }
      this.r.setRenderTarget(null); this.out.value = this.t[0].texture;
    }
  }
  Object.assign(TG, { Ground, Ripples, NOISE });
})();
