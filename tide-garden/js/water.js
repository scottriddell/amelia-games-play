/* How the koi pond looks. What's under the water (the bed, the koi and their shadows) is drawn first, to a picture of its own.
   The surface then shows that picture bent by every ripple, with the sky, lanterns and lightning reflected on top.
   Under-water things live on layer 1, so the main picture never draws them twice. */
(function () {
  'use strict';
  const T = THREE, { NOISE, Ripples } = TG, BED = -2.5, TALL = 32, WIDE = 48, NEAR = 12, RW = 768, RH = 512, PADS = 28, TAU = Math.PI * 2;

  /* A net of sunlight, the way it dances on the bottom of a pool */
  const LIGHTNET = `
    float lightnet(vec2 p,float t){ p=mod(p*1.15,6.28318)-250.; vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float k=t*(1.-3.5/float(n+1)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005))); }
      c=1.17-pow(c/4.,1.4); return pow(abs(c),8.); }`;
  /* How far past the stone edge a spot is. Below zero is open water. */
  const SHOREWARD = 'uniform vec4 uBank; float shoreward(vec2 w){ return max(abs(w.x)-(uBank.x+uBank.y*w.y),max(uBank.z-w.y,w.y-uBank.w)); }';
  /* How a koi bends: still at the nose, more and more towards the tail. aSwim: where it is in its stroke, how hard, how much it's turning. */
  const BEND = `
    attribute vec4 aSwim; float bend(float z){ float u=clamp((.7-z)/2.1,0.,1.2); return aSwim.y*(pow(u,1.6)*.40*sin(aSwim.x-u*3.3)+(1.-u)*.03*sin(aSwim.x+.6))+aSwim.z*(u*u*.62-.06); }`;

  /* ---------- One koi: a smooth body and its fins, in a single shape about 2.5 long with its nose at +z ---------- */
  function koiShape() {
    const pos = [], part = [], idx = [], KEYS = [[0, .02], [.02, .10], [.06, .165], [.13, .225], [.24, .275], [.38, .30], [.52, .275], [.66, .215], [.8, .14], [.92, .085], [1, .07]];
    const wide = s => { let i = 1; while (i < KEYS.length - 1 && s > KEYS[i][0]) i++; const [a, b] = [KEYS[i - 1], KEYS[i]], p = KEYS[i - 2] || a, n = KEYS[i + 1] || b, h = b[0] - a[0], k = (s - a[0]) / h, m0 = (b[1] - p[1]) / (b[0] - p[0]) * h, m1 = (n[1] - a[1]) / (n[0] - a[0]) * h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[1] + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * b[1] + (k3 - k2) * m1; };
    const NR = 40, NA = 18; for (let j = 0; j <= NR; j++) { const s = (j / NR) ** 1.35, w = wide(s), z = 1 - s * 1.82; for (let i = 0; i <= NA; i++) { const a = i / NA * TAU; pos.push(Math.sin(a) * w, Math.cos(a) * w * (Math.cos(a) > 0 ? .86 : .8) - s * .02, z); part.push(0, 0); } }
    const row = NA + 1; for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * row + i, b = a + row; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    /* a fin is a fan: root, direction, how wide it spreads, and how long each ray is */
    const fan = (root, dir, spread, long, lift, rootWide, seg = 12, nr = 6) => { const at = pos.length / 3; for (let j = 0; j <= nr; j++) for (let i = 0; i <= seg; i++) { const q = i / seg * 2 - 1, k = j / nr, a = dir + q * spread, L = long(q) * k; pos.push(root[0] + Math.cos(dir) * q * rootWide + Math.sin(a) * L, root[1] + lift(q, k), root[2] - Math.sin(dir) * q * rootWide + Math.cos(a) * L); part.push(1, k); } for (let j = 0; j < nr; j++) for (let i = 0; i < seg; i++) { const a = at + j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
    fan([0, .0, -.76], Math.PI, .60, q => .52 + .36 * Math.abs(q) ** 1.2, (q, k) => .05 * Math.sin(q * 5) * k, .06, 18, 8);
    for (const s of [-1, 1]) { fan([s * .21, -.07, .47], s * 1.95, .50, q => .50 * (1 - .28 * q * q), (q, k) => -.05 * k + .03 * Math.cos(q * 4) * k, .05); fan([s * .17, -.12, -.12], s * 2.35, .42, q => .30 * (1 - .25 * q * q), (q, k) => -.04 * k, .04, 8, 4); }
    /* the fin along its back leans over, so it can be seen from above */
    { const at = pos.length / 3, N = 14; for (let j = 0; j <= 3; j++) for (let i = 0; i <= N; i++) { const q = i / N, h = Math.sin(q * Math.PI) ** .55 * (1 - q * .35) * .22 * j / 3, z = .36 - q * .78 - j / 3 * .10; pos.push(h * .62, .235 - q * q * .09 + h * .7, z); part.push(1, j / 3); } for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const a = at + j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
    /* whiskers */
    for (const s of [-1, 1]) { const at = pos.length / 3; for (let j = 0; j <= 5; j++) for (const e of [-1, 1]) { const k = j / 5; pos.push(s * (.10 + k * .17) + e * .008, -.05 - k * .04, .93 + .10 * k * (1 - k * 1.5) + e * .008); part.push(1, .2); } for (let j = 0; j < 5; j++) { const a = at + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aPart', new T.Float32BufferAttribute(part, 2)); g.setIndex(idx); g.computeVertexNormals();
    /* hide the seam under the belly */
    const n = g.attributes.normal; for (let j = 0; j <= NR; j++) { const a = j * row, b = a + NA, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } return g;
  }

  /* Coats. base, patch, spots, then how much of it is patch, how much is spots, and whether it has just one red cap */
  const COATS = [
    [0xfaf3ea, 0xe2482b, 0x22242b, .50, 0, 0], [0xf6b53c, 0xffd273, 0x22242b, .42, 0, 0], [0xfaf3ea, 0xdf4a2c, 0x1e2027, .46, .36, 0], [0x8fa9bd, 0x5f7f99, 0xe98a4a, .5, .16, 0], [0xfdf8f2, 0xdb2f28, 0x22242b, 0, 0, 1],
    [0x26282f, 0xe4532f, 0xf5efe6, .47, .34, 0], [0xf7793a, 0xfaf1e6, 0x22242b, .34, 0, 0], [0xf3ece2, 0x3c4048, 0x22242b, .44, .1, 0], [0xfff1cf, 0xf0a032, 0x22242b, .48, 0, 0], [0xfaf3ea, 0xe2482b, 0x22242b, .36, .12, 0],
  ];

  class Pond {
    constructor(view, count) {
      this.view = view; this.r = view.r; this.count = count; const { look, scene } = view;
      this.rip = new Ripples(view.r, { w: RW, h: RH, wide: WIDE, tall: TALL, near: NEAR, ratio: (TALL / WIDE).toFixed(4), keep: .991, batch: 6 });
      this.u = { ...look, uTime: { value: 0 }, uRip: this.rip.out, uUnder: { value: null }, uRes: { value: new T.Vector2() }, uWhirl: { value: new T.Vector4() }, uPads: { value: Array.from({ length: PADS }, () => new T.Vector3(0, 0, 0)) }, uLamp: { value: Array.from({ length: 4 }, () => new T.Vector4()) }, uRain: { value: 0 }, uBolt: { value: new T.Vector3(0, 0, 0) }, uBow: { value: 0 }, uBank: { value: new T.Vector4(99, 0, -99, 99) } };
      this.group = new T.Group(); this.group.visible = false; scene.add(this.group); this.makeBed(); this.makeKoi(); this.makeSurface(); this.makeRain(); this.makeDrops();
      for (const o of scene.children) if (o.isLight) o.layers.enable(1);
    }
    add(mesh, layer = 0, order = 0) { mesh.frustumCulled = false; mesh.layers.set(layer); mesh.renderOrder = order; this.group.add(mesh); return mesh; }

    makeBed() {
      const m = new T.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
        fragmentShader: `varying vec3 vP; uniform vec3 uShallow,uDeep,uSunCol,uSunDir,uAmb; uniform float uTime,uGloom,uNight,uFlash; uniform vec3 uPads[${PADS}]; uniform vec4 uLamp[4]; ${SHOREWARD} ${NOISE} ${LIGHTNET}
          /* rounded pebbles: how near the middle of one we are, which one it is, and which way its middle lies */
          vec4 pebble(vec2 p){ vec2 i=floor(p),f=fract(p),at=vec2(0.); float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=g+.15+.7*vec2(hash(i+g),hash(i+g+51.))-f; float d=dot(o,o); if(d<a){ b=a; a=d; at=o; id=hash(i+g+7.); } else if(d<b) b=d; } return vec4(sqrt(b)-sqrt(a),id,at); }
          /* river stones: slate, sand, moss and the odd pale one */
          vec3 stoneCol(float k){ return k<.3?vec3(.80,.86,.90):k<.58?vec3(1.06,.99,.86):k<.86?vec3(.88,.95,.86):vec3(1.22,1.18,1.08); }
          void main(){ vec2 w=vP.xz; float big=fbm(w*.13+3.), mid=fbm(w*.45);
            /* big stones here and there, small ones packed between them */
            vec4 s=pebble(w*.85+mid*.4), q=pebble(w*2.1+9.); vec2 lit=normalize(uSunDir.xz); float large=step(.52,s.y)*smoothstep(.10,.30,s.x);
            vec3 small=stoneCol(fract(q.y*7.3))*(.78+.26*smoothstep(0.,.42,q.x))*(1.-.24*dot(q.zw,lit)), huge=stoneCol(fract(s.y*9.1))*(.86+.24*smoothstep(.1,.6,s.x))*(1.-.34*dot(s.zw,lit));
            vec3 c=mix(uDeep*1.1,uShallow*1.12,.30+.62*smoothstep(.28,.70,big)); c*=mix(small*(1.-.35*step(.52,s.y)*smoothstep(-.05,.12,s.x)),huge,large);
            /* weed and shade in soft patches */
            c=mix(c,uDeep*.62,smoothstep(.52,.76,fbm(w*.21+20.))*.55);
            float net=lightnet(w+mid*1.2,uTime*.42)*(.45+.75*big); vec2 slant=uSunDir.xz/max(uSunDir.y,.3)*${(-BED * .62).toFixed(2)};
            float shade=1.; for(int i=0;i<${PADS};i++){ float d=distance(w+slant,uPads[i].xy); shade*=1.-.55*step(.01,uPads[i].z)*(1.-smoothstep(uPads[i].z*.55,uPads[i].z*1.3,d)); }
            shade*=1.-.6*smoothstep(-1.1,.5,shoreward(w+slant)+(mid-.5)*1.4); c*=1.-.35*smoothstep(-1.,.8,shoreward(w));
            vec3 col=c*(uAmb*(1.-.3*uGloom)+uSunCol*.55*shade); col+=uSunCol*mix(uShallow,vec3(1.),.35)*net*.95*shade*(1.-.75*uGloom)*(1.-.45*uNight);
            for(int i=0;i<4;i++){ vec2 d=w-uLamp[i].xz; col+=c*vec3(2.6,1.35,.5)*uLamp[i].w*exp(-dot(d,d)*.16)*.55; }
            col+=c*uFlash*vec3(1.,1.15,1.5)*1.1; gl_FragColor=vec4(col,1.); }` });
      const mesh = this.add(new T.Mesh(new T.PlaneGeometry(130, 90).rotateX(-Math.PI / 2), m), 1); mesh.position.set(0, BED, -8);
    }

    makeKoi() {
      const g = koiShape(), n = this.count, col = (k, s = 1) => { const a = new Float32Array(n * 3), c = new T.Color(); for (let i = 0; i < n; i++) { c.set(COATS[i % COATS.length][k]).multiplyScalar(s); a.set([c.r, c.g, c.b], i * 3); } return new T.InstancedBufferAttribute(a, 3); };
      this.swim = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('aSwim', this.swim); g.setAttribute('aBase', col(0)); g.setAttribute('aMark', col(1)); g.setAttribute('aSpot', col(2));
      const coat = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = COATS[i % COATS.length]; coat.set([i * 7.31 + 1.7, c[3], c[4], c[5]], i * 4); } g.setAttribute('aCoat', new T.InstancedBufferAttribute(coat, 4)); g.instanceCount = n;
      const skin = above => { const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .38, envMapIntensity: .7, side: T.DoubleSide, fog: false });
        m.onBeforeCompile = s => {
          Object.assign(s.uniforms, this.u);
          s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aPart; attribute vec3 aBase,aMark,aSpot; attribute vec4 aCoat; varying vec3 vO,vW,vBase,vMark,vSpot; varying vec4 vCoat; varying vec2 vPart; ${BEND}`)
            .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat slope=(bend(position.z+.02)-bend(position.z-.02))/.04; objectNormal.z-=slope*objectNormal.x; objectNormal=normalize(objectNormal);')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x+=bend(position.z); transformed.y+=aPart.x*aPart.y*.035*sin(aSwim.x*.7+position.x*3.); vO=position; vPart=aPart; vBase=aBase; vMark=aMark; vSpot=aSpot; vCoat=aCoat; vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
          s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO,vW,vBase,vMark,vSpot; varying vec4 vCoat; varying vec2 vPart; uniform vec3 uDeep,uShallow,uSunCol,uAmb; uniform float uTime,uGloom,uNight; ${NOISE} ${LIGHTNET}`)
            .replace('#include <clipping_planes_fragment>', above ? 'if(vW.y<.0) discard;' : '')
            .replace('#include <color_fragment>', `
              /* soft-edged patches, mostly along the back, as if brushed on */
              vec2 q=vO.xz*vec2(2.1,1.45)+vCoat.x*vec2(3.7,1.9); float n=noise(q)*.72+noise(q*2.3+4.)*.28, top=smoothstep(-.16,.06,vO.y);
              vec3 c=vBase; c=mix(c,vMark,smoothstep(1.-vCoat.y-.045,1.-vCoat.y+.045,n+.12)*top*(1.-vPart.x)*step(.01,vCoat.y));
              float n2=noise(q*1.7+31.)*.7+noise(q*4.1+9.)*.3; c=mix(c,vSpot,smoothstep(1.-vCoat.z-.03,1.-vCoat.z+.03,n2+.10)*top*(1.-vPart.x)*step(.01,vCoat.z));
              c=mix(c,vMark,vCoat.w*(1.-smoothstep(.115,.14,length(vO.xz-vec2(0.,.66))))*step(0.,vO.y));
              /* scales, fading out on the head */
              vec2 sc=vec2(vO.x*17.,vO.z*13.); sc.x+=.5*mod(floor(sc.y),2.); vec2 sf=fract(sc)-vec2(.5,.15); c*=1.-.13*smoothstep(.34,.52,length(sf))*(1.-vPart.x)*smoothstep(.52,.3,vO.z)*top;
              /* fins are thin: paler, with fine rays, and a little water shows through their edges */
              if(vPart.x>.5){ c=mix(vBase,vec3(1.),.25); c=mix(c,uShallow,.18+.42*vPart.y); }
              /* eyes */
              float eye=min(length(vO-vec3(.172,.045,.80)),length(vO-vec3(-.172,.045,.80))); c=mix(c,vec3(.015),(1.-smoothstep(.030,.040,eye))*(1.-vPart.x));
              diffuseColor.rgb=c;`)
            .replace('#include <opaque_fragment>', above ? '#include <opaque_fragment>' : `
              outgoingLight*=1.+lightnet(vW.xz+.4,uTime*.42)*.75*(1.-.75*uGloom)*(1.-.5*uNight)*clamp(normal.y+.6,0.,1.); outgoingLight=mix(outgoingLight,uDeep*(uAmb+uSunCol*.7),clamp(-vW.y*.27,0.,.62));
              #include <opaque_fragment>`);
        };
        m.customProgramCacheKey = () => 'koi' + above; return m; };
      const make = (mat, layer, order) => { const m = this.add(new T.InstancedMesh(g, mat, n), layer, order); if (this.koi) m.instanceMatrix = this.koi.instanceMatrix; return m; };
      this.koi = make(skin(false), 1, 2); this.koi.instanceMatrix.setUsage(T.DynamicDrawUsage); this.leapers = make(skin(true), 0, 1); this.leapers.castShadow = false;
      /* shadows: each koi pressed flat on the bed. "Darkest wins" blending keeps overlapping fins from doubling up. */
      const dark = new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.MinEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
        vertexShader: `uniform vec3 uSunDir; ${BEND} void main(){ vec3 p=position; p.x+=bend(p.z); p.xz*=1.06; vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); w.xz-=uSunDir.xz/max(uSunDir.y,.3)*.62*(w.y-(${BED.toFixed(1)})); w.y=${(BED + .03).toFixed(2)}; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: 'uniform vec3 uShallow,uDeep,uAmb,uSunCol; void main(){ gl_FragColor=vec4(mix(uDeep,uShallow,.34)*(uAmb*.66+uSunCol*.14),1.); }' });
      make(dark, 1, 1);
    }

    makeSurface() {
      const m = new T.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
        fragmentShader: `varying vec3 vP; uniform sampler2D uRip,uUnder; uniform vec2 uRes; uniform vec3 uShallow,uDeep,uFoam,uSunCol,uSunDir,uAmb,uSky,uBack; uniform float uTime,uNight,uGloom,uFlash,uRain,uBow; uniform vec4 uWhirl,uLamp[4]; uniform vec3 uBolt; ${SHOREWARD} ${NOISE}
          float zig(float y,float s){ return (noise(vec2(y*.42,s))-.5)*5.+(noise(vec2(y*1.5,s+9.))-.5)*1.7+(noise(vec2(y*4.,s+19.))-.5)*.5; }
          void main(){ vec2 w=vP.xz; float t=uTime;
            /* slope of the water here: slow swells everywhere, then the real ripples on top */
            vec2 g=vec2(0.); g+=vec2(.8,.6)*cos(dot(w,vec2(.8,.6))*.9+t*.7)*.012; g+=vec2(-.5,.86)*cos(dot(w,vec2(-.5,.86))*1.5-t*.9)*.010; g+=vec2(.2,-.98)*cos(dot(w,vec2(.2,-.98))*2.7+t*1.3)*.006;
            g+=(vec2(noise(w*1.1+vec2(t*.18,0.)),noise(w*1.1+vec2(40.,t*.16)))-.5)*.035;
            vec2 uv=vec2(w.x/${WIDE.toFixed(1)}+.5,(${NEAR.toFixed(1)}-w.y)/${TALL.toFixed(1)}), px=vec2(${(1 / RW).toFixed(7)},${(1 / RH).toFixed(7)}), e=min(uv,1.-uv); float in_=smoothstep(0.,.03,min(e.x,e.y));
            vec2 rg=vec2(texture2D(uRip,uv+vec2(px.x,0.)).r-texture2D(uRip,uv-vec2(px.x,0.)).r,texture2D(uRip,uv-vec2(0.,px.y)).r-texture2D(uRip,uv+vec2(0.,px.y)).r)*in_*2.1; g+=rg/(1.+1.1*length(rg));
            /* a whirlpool: the water slopes down to its middle, with arms wound round it */
            vec2 wq=w-uWhirl.xy; float wp=abs(uWhirl.z), wr=length(wq)+.001, arms=sin(3.*(atan(wq.y,wq.x)-uWhirl.w+sign(uWhirl.z)*1.7*log(wr+.12))); arms=smoothstep(.2,1.,arms)*smoothstep(.3,.9,wr)*smoothstep(4.6,1.2,wr)*wp; g+=wq/wr*wp*.9*wr*exp(-wr*wr*.35);
            vec3 n=normalize(vec3(-g.x,1.,-g.y)), v=normalize(cameraPosition-vP);
            vec3 under=texture2D(uUnder,clamp(gl_FragCoord.xy/uRes+vec2(n.x,-n.z)*.078*(1.-.45*uRain),.002,.998)).rgb; under=mix(under,uDeep*.25,.8*wp*exp(-wr*wr*.9));
            /* the sky over the pond: open at the top, with slow soft clouds, and heavier when it storms */
            vec3 r=reflect(-v,n); vec2 up=w+r.xz/max(r.y,.2)*13.; float cloud=smoothstep(.36,.70,fbm(up*.085+vec2(t*.012,0.)));
            vec3 sky=mix(uSky*.55,uBack,cloud); sky=mix(sky,sky*vec3(.42,.47,.55),uGloom*.8); float see=.10+.90*pow(1.-clamp(dot(n,v),0.,1.),3.); vec3 col=mix(under,sky*(uAmb+uSunCol*.35),see*(.75-.2*uNight));
            /* the moon, lying on the water until something wobbles it */
            if(uNight>.02){ vec2 q=w+rg*5.+(g-rg)*2.5-vec2(-5.4,-2.4); q.y*=.9; float m=length(q), on=uNight*(1.-uGloom), sea=smoothstep(.42,.66,noise(q*1.9+5.)*.65+noise(q*4.3)*.35); col+=vec3(.86,.92,1.)*on*((.50-.17*sea)*smoothstep(1.0,.90,m)+.15*exp(-m*m*.2)); }
            /* light catching the side of each ring, and glitter where one throws the sun at you */
            float facing=dot(g,-uSunDir.xz); col+=mix(uSunCol,uFoam,.4)*clamp(facing*1.15,0.,.55)*(1.-.35*uGloom); col*=1.-clamp(-facing*.85,0.,.32);
            vec3 h=normalize(v+uSunDir); col+=uSunCol*pow(clamp(dot(n,h),0.,1.),240.)*2.2*(1.-uGloom*.8);
            for(int i=0;i<4;i++){ vec3 d=vec3(uLamp[i].x,uLamp[i].y,uLamp[i].z)-vP; float l=length(d); vec3 hl=normalize(v+d/l); float k=uLamp[i].w; col+=vec3(1.,.62,.26)*k*(pow(clamp(dot(n,hl),0.,1.),150.)*1.5/(1.+l*.25)+.10*exp(-l*l*.22)); }
            col=mix(col,uFoam*(uAmb+uSunCol*.6),arms*.45);
            /* dim where the water meets the stones */
            col*=1.-.38*smoothstep(-.55,.25,shoreward(w));
            /* rain roughens the whole pond a little, so it turns paler and softer */
            col=mix(col,sky*(uAmb+uSunCol*.3)*1.1,uRain*.13);
            if(uBow>.01){ float q=(length(w+n.xz*7.-vec2(-1.,13.))-13.2)/2.6; vec3 hue=clamp(abs(mod((1.-q)*.78*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); col+=mix(hue,vec3(1.),.15)*smoothstep(0.,.22,q)*smoothstep(1.,.78,q)*uBow*.21*(.6+.4*cloud); }
            /* lightning: the whole sky lights up, and the bolt itself wriggles on the water */
            float calm=1.-.86*uRain, bx=w.x+n.x*6.*calm-uBolt.x-zig(w.y+n.z*3.*calm,uBolt.y), fork=w.x+n.x*6.*calm-uBolt.x-zig(-1.5,uBolt.y)-(w.y+1.5)*.55-zig(w.y*1.3+n.z*3.*calm,uBolt.y+40.)*.6+zig(-1.95,uBolt.y+40.)*.6;
            float bolt=(.035/(abs(bx)+.035)+.10*exp(-bx*bx*.5))*smoothstep(7.5,2.,w.y)+(.02/(abs(fork)+.03)*.6)*step(-1.5,w.y)*smoothstep(6.,0.,w.y);
            col+=vec3(.72,.80,1.)*(uFlash*(.10+.55*cloud*see*3.)+uBolt.z*bolt*(1.5+1.3*uRain));
            gl_FragColor=vec4(col,1.); }` });
      const mesh = this.add(new T.Mesh(new T.PlaneGeometry(130, 90).rotateX(-Math.PI / 2), m)); mesh.position.set(0, 0, -8);
    }

    /* Falling rain, and the soft little ring each drop leaves where it lands. Kept faint and slow: it's for watching, not for weather reports. */
    makeRain() {
      const N = this.most = 240, g = new T.InstancedBufferGeometry(), a = new Float32Array(N * 4); for (let i = 0; i < N; i++) a.set([Math.random(), Math.random(), Math.random(), (i + .5) / N], i * 4);
      g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aR', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
      const soft = { uniforms: this.u, transparent: true, depthWrite: false, side: T.DoubleSide };
      this.streaks = this.add(new T.Mesh(g, new T.ShaderMaterial({ ...soft, vertexShader: `attribute vec4 aR; uniform float uTime,uRain; varying vec2 vQ; varying float vA;
          void main(){ float fall=fract(uTime*(.80+aR.z*.25)+aR.z*7.), y=mix(17.,-.9,fall)+position.y*1.3; float turn=floor(uTime*(.80+aR.z*.25)+aR.z*7.); vec2 c=fract(aR.xy+vec2(.618,.381)*turn); vec3 p=vec3((c.x-.5)*40.+y*.09,y,mix(-15.,10.,c.y));
            vec4 m=viewMatrix*vec4(p,1.); m.x+=position.x*.021; vQ=vec2(position.x,position.y); vA=step(aR.w,uRain)*step(0.,y); gl_Position=projectionMatrix*m; }`,
        fragmentShader: 'varying vec2 vQ; varying float vA; uniform vec3 uFoam,uAmb; uniform float uFlash; void main(){ float a=vA*(1.-abs(vQ.x))*sin(vQ.y*3.14159)*.17; if(a<.004) discard; gl_FragColor=vec4(mix(uFoam,vec3(1.),.3)*(uAmb+.55+uFlash),a); }' })), 0, 8);
      const P = this.pips = 260, c = new T.InstancedBufferGeometry(); c.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); c.setIndex([0, 2, 1, 0, 3, 2]); this.born = new T.InstancedBufferAttribute(new Float32Array(P * 4).fill(-99), 4).setUsage(T.DynamicDrawUsage); c.setAttribute('aB', this.born); c.instanceCount = P; this.pip = 0;
      this.crowns = this.add(new T.Mesh(c, new T.ShaderMaterial({ ...soft, vertexShader: 'attribute vec4 aB; uniform float uTime; varying vec2 vQ; varying float vK; void main(){ vK=(uTime-aB.z)/.95; vQ=position.xz; float s=vK<0.||vK>1.?0.:aB.w*(.3+1.1*sqrt(vK)); gl_Position=projectionMatrix*viewMatrix*vec4(aB.x+position.x*s,.03,aB.y+position.z*s,1.); }',
        fragmentShader: 'varying vec2 vQ; varying float vK; uniform vec3 uFoam,uAmb,uSunCol; void main(){ float r=length(vQ), a=exp(-pow((r-.72)*7.,2.))*(1.-vK)*smoothstep(0.,.12,vK)*.30; if(a<.01) discard; gl_FragColor=vec4(uFoam*(uAmb+uSunCol*.7+.15),a); }' })), 0, 3);
    }
    crown(x, z, size) { this.born.setXYZW(this.pip++ % this.pips, x, z, this.u.uTime.value, size); this.born.needsUpdate = true; }

    /* Round drops thrown up when a koi jumps */
    makeDrops() { const N = 70; this.drops = this.add(new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshStandardMaterial({ color: 0xe6f6f6, roughness: .12, envMapIntensity: 1.4, fog: false }), N), 0, 4); this.drop = Array.from({ length: N }, () => ({ on: false })); this.dropAt = 0; this.o = new T.Object3D(); this.drops.visible = false; }
    fling(x, z, n, k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (.6 + Math.random() * 1.5) * k; Object.assign(this.drop[this.dropAt++ % this.drop.length], { on: true, x, y: .1, z, vx: Math.cos(a) * v, vy: (2.6 + Math.random() * 2.6) * k, vz: Math.sin(a) * v, r: .035 + Math.random() * .06 }); } this.drops.visible = true; }
    moveDrops(dt) { if (!this.drops.visible) return; let any = false; this.drop.forEach((p, i) => { if (p.on) { any = true; p.vy -= 9.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0) { p.on = false; this.poke(p.x, p.z, -.16, .14); this.crown(p.x, p.z, p.r * 2.4); } } this.o.position.set(p.x || 0, p.on ? p.y : -9, p.z || 0); this.o.scale.setScalar(p.on ? p.r : .001); this.o.updateMatrix(); this.drops.setMatrixAt(i, this.o.matrix); }); this.drops.instanceMatrix.needsUpdate = true; this.drops.visible = any; }

    /* size: how wide, in the same units as everything else in the world */
    poke(x, z, force, size) { this.rip.poke(x, z, force, size / WIDE); }

    /* fish: [{ x, y, z, face, pitch, roll, size, phase, hard, turn }] */
    step(dt, t, { fish, pads, lamps, whirl, rain, bolt, bow }) {
      const u = this.u, o = this.o; u.uTime.value = t; u.uBow.value = bow; u.uRain.value = rain; u.uBolt.value.set(...bolt); u.uWhirl.value.set(whirl.x, whirl.z, whirl.power * whirl.way, whirl.angle); this.streaks.visible = rain > .01;
      pads.slice(0, PADS).forEach((p, i) => u.uPads.value[i].set(...p)); for (let i = pads.length; i < PADS; i++) u.uPads.value[i].set(0, 0, 0); lamps.forEach((l, i) => u.uLamp.value[i].set(...l));
      let out = false; o.rotation.order = 'YXZ'; fish.forEach((f, i) => { o.position.set(f.x, f.y, f.z); o.rotation.set(f.pitch, f.face, f.roll); o.scale.setScalar(f.size); o.updateMatrix(); this.koi.setMatrixAt(i, o.matrix); this.swim.setXYZW(i, f.phase, f.hard, f.turn, 0); out ||= f.y > -.4 * f.size; }); o.rotation.set(0, 0, 0); this.koi.instanceMatrix.needsUpdate = this.swim.needsUpdate = true; this.leapers.visible = out;
      this.moveDrops(dt); this.rip.step(dt);
    }
    /* Draws what's under the water. It's always seen through ripples, so it can be a little less sharp than the rest. */
    paint() {
      const { r, view } = this, { width, height } = view.pic, w = Math.round(width * .8), h = Math.round(height * .8); if (!this.below || this.below.width !== w || this.below.height !== h) { if (this.below) this.below.dispose(); this.below = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 2 }); this.u.uUnder.value = this.below.texture; } this.u.uRes.value.set(width, height);
      const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; view.cam.layers.set(1); r.setRenderTarget(this.below); r.render(view.scene, view.cam); r.setRenderTarget(null); view.cam.layers.set(0); r.shadowMap.autoUpdate = auto;
    }
  }
  TG.Pond = Pond;
})();
