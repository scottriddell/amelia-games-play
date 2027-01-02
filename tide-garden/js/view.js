/* Light, camera and the soft-focus "tiny toy world" finish. */
(function () {
  'use strict';
  const T = THREE, C = h => new T.Color(h), K = TG.WORLD.k, BACK = 24.5 * K;
  const LIGHTS = {
    day: { sun: C(0xfff0da), power: 2.7, dir: [-9.5, 7.6, 3.2], sky: C(0xe9e6ff), floor: C(0xf3b9ae), fill: 1.0, env: .36, back: C(0xf9d3d3), sand: C(0xf7d3c0), sandDeep: C(0xcb9690), shallow: C(0x8fe3dc), deep: C(0x1fa9b0), foam: C(0xf1f0f2), glow: C(0x66e6ff), amb: C(0x8a8a94), sea: 1, night: 0, lamp: .6, expo: .92 },
    dusk: { sun: C(0xffbf94), power: 2.3, dir: [-10.5, 5.4, 2.6], sky: C(0xd3b8f0), floor: C(0xd98ab0), fill: .8, env: .3, back: C(0xeaa3b8), sand: C(0xefc3bd), sandDeep: C(0x9a6484), shallow: C(0xa3bfe6), deep: C(0x4f6bb8), foam: C(0xfff0ea), glow: C(0xffc6a8), amb: C(0x8a7488), sea: .95, night: .12, lamp: 1.7, expo: .92 },
    night: { sun: C(0xa9bcff), power: 1.5, dir: [7, 9, 2.4], sky: C(0x7f8be0), floor: C(0x58408c), fill: .8, env: .22, back: C(0x2b2a66), sand: C(0xb5a4dc), sandDeep: C(0x5f4f9c), shallow: C(0x3f9fd0), deep: C(0x1c3f8c), foam: C(0xd6ecff), glow: C(0x49e4ff), amb: C(0x565a90), sea: .8, night: 1, lamp: 3.4, expo: .95 },
  };
  const COLORS = ['sun', 'sky', 'floor', 'back', 'sand', 'sandDeep', 'shallow', 'deep', 'foam', 'glow', 'amb'], NUMS = ['power', 'fill', 'env', 'night', 'lamp', 'expo', 'sea'];

  class View {
    constructor(canvas) {
      const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping;
      this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, 2, 140); this.now = {}; const d = LIGHTS.day; for (const k of COLORS) this.now[k] = d[k].clone(); for (const k of NUMS) this.now[k] = d[k]; this.now.dir = new T.Vector3(...d.dir); this.goal = 'day'; this.white = C(0xffffff);
      this.sun = new T.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 18, bottom: -18, near: 1, far: 75 }); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 5;
      this.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1); this.scene.add(this.sun, this.sun.target, this.hemi); this.scene.background = this.now.back.clone(); this.scene.fog = new T.Fog(0xffffff, 24, 52);
      const pm = new T.PMREMGenerator(r); this.scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture;
      this.lamps = [-3.5, 3.5].map(x => { const p = new T.PointLight(0xffb45e, 0, 9 * K, 1.6); p.position.set(x * K, 1.1 * K, -5.5 * K); this.scene.add(p); return p; });
      this.look = { uSandCol: { value: this.now.sand }, uSandDeep: { value: this.now.sandDeep }, uShallow: { value: this.now.shallow }, uDeep: { value: this.now.deep }, uFoam: { value: this.now.foam }, uGlow: { value: this.now.glow }, uSunCol: { value: new T.Color() }, uSunDir: { value: new T.Vector3() }, uAmb: { value: this.now.amb }, uNight: { value: 0 } };
      this.makeFinish(); this.ray = new T.Raycaster(); this.scale = Math.min(devicePixelRatio || 1, 1.75); this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; this.size();
    }
    makeFinish() {
      const full = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy*2.,0.,1.); }', u = this.fu = { uPic: { value: null }, uGlowTex: { value: null }, uPx: { value: new T.Vector2() }, uDir: { value: new T.Vector2() }, uNight: this.look.uNight };
      const mat = (fs, tm) => new T.ShaderMaterial({ uniforms: u, vertexShader: full, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: !!tm });
      this.bright = mat('varying vec2 vUv; uniform sampler2D uPic; uniform vec2 uPx; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1))*2.-1.; c+=min(texture2D(uPic,vUv+o*uPx*1.5).rgb,vec3(3.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.85,1.7,l),1.); }');
      this.blur = mat('varying vec2 vUv; uniform sampler2D uGlowTex; uniform vec2 uDir; void main(){ vec3 c=texture2D(uGlowTex,vUv).rgb*.2; float w[4]=float[4](.17,.12,.075,.035); for(int i=0;i<4;i++){ vec2 o=uDir*(float(i)*2.+1.5); c+=(texture2D(uGlowTex,vUv+o).rgb+texture2D(uGlowTex,vUv-o).rgb)*w[i]; } gl_FragColor=vec4(c,1.); }');
      this.finish = mat(`varying vec2 vUv; uniform sampler2D uPic,uGlowTex; uniform vec2 uPx; uniform float uNight;
        void main(){ float y=vUv.y; float b=max(smoothstep(.84,1.08,y)*.7,smoothstep(.15,-.06,y)*.9); vec3 c=texture2D(uPic,vUv).rgb;
          if(b>.01){ float n=1.; float a0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283; for(int i=1;i<16;i++){ float r=sqrt(float(i)/16.)*b*9.,a=float(i)*2.39996+a0; c+=min(texture2D(uPic,vUv+vec2(cos(a),sin(a))*r*uPx).rgb,vec3(3.)); n+=1.; } c/=n; }
          c+=texture2D(uGlowTex,vUv).rgb*(.22+.35*uNight); vec2 q=vUv-.5; c*=1.-dot(q,q)*(.22+.34*uNight);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`, true);
      this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(1, 1), this.finish); this.quad.frustumCulled = false; this.stage = new T.Scene(); this.stage.add(this.quad);
    }
    size() {
      const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(this.scale); this.r.setSize(w, h, false); const W = Math.round(w * this.scale), H = Math.round(h * this.scale);
      for (const t of [this.pic, this.g1, this.g2]) t && t.dispose(); const o = { type: T.HalfFloatType };
      this.pic = new T.WebGLRenderTarget(W, H, { ...o, samples: 4 }); this.g1 = new T.WebGLRenderTarget(W >> 2, H >> 2, { ...o, depthBuffer: false }); this.g2 = this.g1.clone(); this.fu.uPx.value.set(1 / W, 1 / H).multiplyScalar(this.scale);
      /* Step back on tall screens so there is always a good width of beach to play on */
      const a = w / h; this.cam.aspect = a; const half = Math.tan(T.MathUtils.degToRad(15)); this.far = Math.max(BACK, (a < .6 ? 12 : 16) / (2 * half * a) + 2); this.scene.fog.near = this.far + 6 * K; this.scene.fog.far = this.far + 38 * K; this.cam.updateProjectionMatrix(); this.place(0);
    }
    place(t) { const s = this.still ? 0 : 1, d = this.far, up = .69, k = Math.sqrt(1 - up * up), at = -.7 * K - (d - BACK) * .25; this.cam.position.set(Math.sin(t * .11) * .22 * s, d * up, at + d * k + Math.sin(t * .083) * .12 * s); this.cam.lookAt(0, 0, at); this.cam.updateMatrixWorld(); }
    /* Where a finger is touching the ground */
    ground(px, py, y = 0) { this.aim(px, py); const o = this.ray.ray.origin, d = this.ray.ray.direction, k = (y - o.y) / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k }; }
    aim(px, py) { this.ray.setFromCamera(new T.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam); return this.ray; }
    light(dt, palace, jump) {
      const g = LIGHTS[this.goal], n = this.now, k = jump ? 1 : 1 - Math.exp(-dt * 1.6); for (const c of COLORS) n[c].lerp(g[c], k); for (const c of NUMS) n[c] += (g[c] - n[c]) * k; n.dir.lerp(new T.Vector3(...g.dir), k);
      this.sun.color.copy(n.sun); this.sun.intensity = n.power; this.sun.position.copy(n.dir).multiplyScalar(2.6); this.hemi.color.copy(n.sky); this.hemi.groundColor.copy(n.floor); this.hemi.intensity = n.fill; this.scene.environmentIntensity = n.env; this.scene.background.copy(n.back); this.scene.fog.color.copy(n.back); this.r.toneMappingExposure = n.expo;
      this.look.uSunCol.value.copy(n.sun).lerp(this.white, .5).multiplyScalar(.72 * n.sea); this.look.uSunDir.value.copy(n.dir).normalize(); this.look.uNight.value = n.night; for (const l of this.lamps) l.intensity = n.lamp * 11; palace.userData.glow.emissiveIntensity = .5 + n.lamp * .9;
    }
    draw() {
      const r = this.r, pass = (m, to) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.stage, this.flat); }; r.setRenderTarget(this.pic); r.render(this.scene, this.cam); this.fu.uPic.value = this.pic.texture;
      pass(this.bright, this.g1); this.fu.uGlowTex.value = this.g1.texture; this.fu.uDir.value.set(1 / this.g1.width, 0); pass(this.blur, this.g2); this.fu.uGlowTex.value = this.g2.texture; this.fu.uDir.value.set(0, 1 / this.g1.height); pass(this.blur, this.g1); this.fu.uGlowTex.value = this.g1.texture; pass(this.finish, null);
    }
  }
  TG.View = View;
})();
