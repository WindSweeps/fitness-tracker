(() => {
  'use strict';
  const M = window.FormMotion;
  const {add,sub,mul,dot,cross,mix,unit,dist} = M;
  const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];
  const rad = Math.PI/180;
  const mid = pair => mix(pair[0],pair[1],.5);
  const colors = {
    skin:0xc7d5d0, shade:0x9eb1aa, hair:0x263839, rubber:0x223336, pad:0x385054,
    steel:0x829896, cable:0x394f52, accent:0xe76236, primary:0xe45732, secondary:0x1b8980,
    shorts:0x29414a, stripe:0xc7ed66, white:0xf6fbef, shadow:0x77918a
  };
  for (const [key,c] of Object.entries(colors)) colors[key]=[c>>16,(c>>8)&255,c&255].map(v=>v/255);

  // 表面由可重复使用的圆环构成，法线跟随各轴缩放。
  function geometry(gl, rings, count=20) {
    const vertices=[], indices=[];
    rings.forEach(([y,r,ny,nr], j)=>{
      for(let i=0;i<count;i++) {
        const a=2*Math.PI*i/count, x=Math.cos(a), z=Math.sin(a);
        vertices.push(r*x,y,r*z,nr*x,ny,nr*z);
        if (j) {
          const k=(j-1)*count+i, n=(j-1)*count+(i+1)%count;
          indices.push(k,k+count,n,n,k+count,n+count);
        }
      }
    });
    const vertex=gl.createBuffer(), index=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return {vertex,index,size:indices.length};
  }

  function renderer(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true});
    if(!gl) throw new Error('无法启用 WebGL，请检查浏览器的图形加速设置。');
    function shader(kind,source) {
      const s=gl.createShader(kind);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`
      attribute vec3 point,normal;
      uniform vec3 origin,scale,center,view,paint;
      uniform mat3 axes,camera;
      varying vec3 light;
      varying vec2 uv;
      void main(){
        vec3 p=origin+axes*(point*scale);
        gl_Position=vec4((camera*(p-center))*view,1.);
        vec3 n=camera*normalize(axes*(normal/scale));
        float sun=max(0.,dot(n,vec3(-.42,.75,.51)));
        float rim=pow(max(0.,1.-abs(n.z)),3.);
        light=paint*(.76+.29*sun+.10*n.y)+vec3(.048*sun*sun+.065*rim);
        uv=point.xz;
      }`));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec3 light;
      varying vec2 uv;
      uniform float shadow;
      void main(){
        if(shadow>0.){
          float a=shadow*pow(max(0.,1.-dot(uv,uv)),2.);
          gl_FragColor=vec4(.11,.23,.18,a);
        }else gl_FragColor=vec4(light,1.);
      }`));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const u={};
    for(const name of ['origin','scale','center','view','paint','axes','camera','shadow']) u[name]=gl.getUniformLocation(program,name);
    const point=gl.getAttribLocation(program,'point'), normal=gl.getAttribLocation(program,'normal');
    gl.enableVertexAttribArray(point);
    gl.enableVertexAttribArray(normal);
    const sphere=geometry(gl,Array.from({length:15},(_,j)=>{
      const a=Math.PI*(j/14-.5);
      return [Math.sin(a),Math.cos(a),Math.sin(a),Math.cos(a)];
    }));
    const tube=geometry(gl,[[-1,0,-1,0],[-1,.89,-1,0],[-.98,.97,-.6,.8],[-.94,1,0,1],
      [.94,1,0,1],[.98,.97,.6,.8],[1,.89,1,0],[1,0,1,0]],28);
    const block=geometry(gl,[[-1,0,-1,0],[-1,1.28,-1,0],[-.96,1.414,0,1],
      [.96,1.414,0,1],[1,1.28,1,0],[1,0,1,0]],4);
    const ground=geometry(gl,[[0,0,1,0],[0,1,1,0]],32);
    const standard=[X,Y,Z];
    let current,profile;
    function shape(mesh,p,size,mat,basis=standard) {
      if(mesh!==current) {
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vertex);
        gl.vertexAttribPointer(point,3,gl.FLOAT,false,24,0);
        gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index);
        current=mesh;
      }
      gl.uniform3fv(u.origin,p);
      gl.uniform3fv(u.scale,size);
      gl.uniform3fv(u.paint,colors[mat]);
      gl.uniformMatrix3fv(u.axes,false,[...basis[0],...basis[1],...basis[2]]);
      gl.drawElements(gl.TRIANGLES,mesh.size,gl.UNSIGNED_SHORT,0);
    }
    function frame(y,reference) {
      const z=unit(cross(Math.abs(dot(y,reference))>.994 ? (Math.abs(y[2])<.9?Z:Y) : reference,y));
      return [cross(y,z),y,z];
    }
    function beam(mesh,a,b,r,mat,stretch=0) {
      const len=dist(a,b);
      if(len<.00001) return;
      shape(mesh,mix(a,b,.5),[r,len*.5+stretch,r],mat,frame(unit(sub(b,a)),X));
    }
    const rod=(a,b,r,m='steel')=>beam(tube,a,b,r,m);
    const bone=(a,b,r,m='skin',s=.022)=>beam(sphere,a,b,r,m,s);
    const ball=(p,r,m='skin')=>shape(sphere,p,[r,r,r],m);
    function box(p,dimensions,m='pad',tilt=0) {
      const c=Math.cos(tilt*rad), s=Math.sin(tilt*rad), d=Math.SQRT1_2;
      const y=[0,c,s],z=[0,-s,c];
      const size=mul(dimensions,.5);
      // 四边形截面沿对角线对齐。
      const axisA=add(mul(X,size[0]*d),mul(z,size[2]*d));
      const axisB=sub(mul(z,size[2]*d),mul(X,size[0]*d));
      shape(block,p,[1,size[1],1],m,[axisA,y,axisB]);
    }
    function disk(p,axis,r,h,m) {
      shape(tube,p,[r,h*.5,r],m,frame(axis,X));
    }
    function plate(p,axis,r,h,m) {
      disk(p,axis,r,h,m);
      for(const s of [-1,1]) {
        const shift=d=>add(p,mul(axis,s*d));
        disk(shift(h*.50),axis,r*.83,.005,'rubber');
        disk(shift(h*.57),axis,r*.71,.006,m);
        disk(shift(h*.64),axis,r*.235,.008,'steel');
        disk(shift(h*.74),axis,r*.14,.01,'rubber');
      }
    }
    function bar(p) {
      const along=x=>add(p,[x,0,0]);
      rod(along(-1.09),along(1.09),.016,'steel');
      for(const s of [-1,1]){
        rod(along(.71*s),along(1.09*s),.031,'pad');
        plate(along(.91*s),X,.225,.077,'pad');
        disk(along(.97*s),X,.055,.035,'stripe');
        disk(along(1.034*s),X,.03,.115,'steel');
      }
    }
    function shade(p,w,d,opacity) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u.shadow,opacity);
      shape(ground,p,[w,1,d],'shadow');
      gl.uniform1f(u.shadow,0);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
    }
    function material(key,base='skin') {
      return profile.primary.includes(key)?'primary':profile.secondary.includes(key)?'secondary':base;
    }
    function body({hips,shoulders,knees,ankles,elbows,hands,head,feet}) {
      const base=mid(hips), top=mid(shoulders), y=unit(sub(top,base));
      const axes=frame(y,unit(sub(shoulders[1],shoulders[0])));
      const [x,,z]=axes;
      const local=(a,b,c)=>add(add(base,mul(x,a)),add(mul(y,b),mul(z,c)));
      const oval=(a,b,c,w,h,d,m='skin')=>shape(sphere,local(a,b,c),[w,h,d],m,axes);
      const len=dist(top,base);
      oval(0,.16,0,.136,.239,.098);
      oval(0,len-.12,0,.184,.195,.113);
      oval(0,.028,0,.157,.116,.112,'shorts');
      shape(tube,local(0,.098,0),[.145,.012,.107],'stripe',axes);
      bone(top,head,.069,'shade');
      const face=frame(unit(sub(head,top)),x);
      const crown=(a,b,c)=>add(head,add(mul(face[0],a),add(mul(face[1],b),mul(face[2],c))));
      const detail=(a,b,c,w,h,d,m)=>shape(sphere,crown(a,b,c),[w,h,d],m,face);
      detail(0,0,0,.092,.126,.104,'skin');
      detail(0,.056,-.018,.098,.087,.105,'hair');
      detail(0,-.024,.096,.014,.023,.019,'shade');
      for(let i=0;i<2;i++) {
        const s=2*i-1, shoulder=shoulders[i], elbow=elbows[i], hand=hands[i];
        const hip=hips[i], knee=knees[i], ankle=ankles[i];
        detail(s*.088,-.01,-.006,.014,.028,.016,'shade');
        detail(s*.038,.002,.095,.019,.006,.008,'hair');
        bone(local(s*.044,len+.047,-.021),shoulder,.052,material('traps'));
        oval(s*.089,len-.067,.074,.095,.077,.051,material('pecs'));
        oval(s*.105,len-.147,-.049,.078,.149,.056,material('lats'));
        oval(s*.058,len-.086,-.083,.052,.079,.034,material('midBack'));
        oval(s*.046,.232,-.078,.043,.142,.029,material('erectors'));
        oval(s*.107,.206,.045,.042,.109,.056,material('obliques'));
        for(let j=0;j<3;j++) oval(s*.039,.15+j*.066,.083,.039,.035,.024,material('abs'));
        for (let j=0;j<3;j++) oval(s*(.121+.013*j),len-.227+j*.036,.05,.034,.023,.037,material('serratus'));
        oval(s*.077,.013,-.056,.094,.092,.079,material('glutes','shorts'));
        oval(s*.129,.047,-.028,.051,.073,.081,material('gluteMed','shorts'));

        const arm=unit(sub(elbow,shoulder)), fore=unit(sub(hand,elbow));
        const upper=mix(shoulder,elbow,.52);
        const bend=sub(fore,mul(arm,dot(fore,arm)));
        const forward=unit(add(bend,mul(z,.34)));
        bone(shoulder,elbow,.057);
        ball(shoulder,.078,material('sideDelts'));
        ball(add(shoulder,mul(z,.041)),.054,material('frontDelts'));
        ball(add(shoulder,mul(z,-.042)),.054,material('rearDelts'));
        for (const dir of [-1,1]) {
          const p=add(upper,mul(forward,.031*dir));
          const key=dir>0?'biceps':'triceps';
          const active=!profile.unilateral || i===0;
          bone(add(p,mul(arm,-.09)),add(p,mul(arm,.084)),.044,active?material(key):'skin');
        }
        ball(elbow,.045);
        const wrist=mix(elbow,hand,.84);
        rod(elbow,wrist,.034,'skin');
        bone(elbow,mix(elbow,hand,.65),.047,profile.unilateral && i===1?'skin':material('forearms'));
        rod(mix(elbow,hand,.73),wrist,.038,'rubber');
        bone(wrist,hand,.037);
        ball(hand,.049);
        bone(hip,knee,.083);
        const thigh=unit(sub(knee,hip));
        const out=unit(cross(x,thigh));
        const tendon=(key,offset,r)=>bone(add(mix(hip,knee,.22),mul(out,offset)),add(mix(hip,knee,.86),mul(out,offset*.73)),r,material(key));
        tendon('quads',-.04,.065);
        tendon('hamstrings',.043,.058);
        bone(hip,mix(hip,knee,.31),.101,'shorts',.05);
        ball(knee,.064);
        rod(knee,ankle,.043,'skin');
        bone(mix(knee,ankle,.1),mix(knee,ankle,.72),.061,material('calves'));
        const toe=feet?.[i] || add(ankle,[s*.02,.036-ankle[1],.164]);
        const heel=add(ankle,[-s*.008,-.039,-.039]);
        const shoe=unit(sub(toe,heel));
        const bottom=frame(shoe,X)[2];
        bone(heel,toe,.052,'rubber',.039);
        bone(add(heel,mul(bottom,.032)),add(toe,mul(bottom,.021)),.022,'white',.038);
        ball(ankle,.051,'rubber');
        const leg=unit(sub(knee,ankle));
        disk(add(ankle,mul(leg,.047)),leg,.047,.017,'stripe');
      }
    }
    const scene={body,rod,ball,bar,box,plate};
    function draw(id,t,muscles) {
      const config=M.get(id);
      profile={...(muscles || window.FormMuscles.profiles[id]),unilateral:id==='single-arm-triceps-pushdown'};
      const a=config.yaw*rad,b=config.pitch*rad;
      const c=Math.cos(a),s=Math.sin(a),h=Math.cos(b),v=Math.sin(b);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(u.center,config.center);
      gl.uniformMatrix3fv(u.camera,false,[c,s*v,-s*h,0,h,v,s,-c*v,c*h]);
      gl.uniform3f(u.view,2*canvas.height/(canvas.width*config.height),2/config.height,-.24);
      shade([0,0,0],1.17,1.03,.22);
      config.pose(t,scene);
    }
    return {draw};
  }
  function player(root) {
    const canvas=root.querySelector('canvas');
    const toggle=root.querySelector('#motion-toggle'), speed=root.querySelector('#motion-speed');
    const label=root.querySelector('#motion-phase'), slider=root.querySelector('#motion-position');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let view, id, config, profile, request, last, position, running, visible=false, rate=1;
    function paint() {
      view.draw(id,position,profile);
      slider.value=Math.round(position*1000);
      const stage=config.stages.filter(([start])=>position>=start).at(-1)[1];
      if (label.textContent!==stage) label.textContent=stage;
      slider.setAttribute('aria-valuetext',stage+' '+Math.round(position*100)+'%');
    }
    function tick(time) {
      if(last===undefined) last=time;
      if(time-last>=1000/30-1) {
        position=(position+(time-last)*rate/(config.duration*1000))%1;
        last=time;
        paint();
      }
      request=requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(request);
      last=undefined;
      if (running && visible && !document.hidden && !root.hidden) request=requestAnimationFrame(tick);
    }
    function play(on) {
      running=on;
      toggle.setAttribute('aria-label',on?'暂停':'播放');
      toggle.querySelector('path').setAttribute('d',on?'M5 4H10V20H5Z M14 4H19V20H14Z':'M6 4L20 12 6 20Z');
      sync();
    }
    function show(preset,muscles) {
      id=preset?.id;
      config=M.get(id);
      root.hidden=!config;
      play(false);
      if(!config) return;
      canvas.setAttribute('aria-label',preset.name+'动作演示');
      position=0;
      profile=muscles;
      if (!view && !canvas.getContext('webgl',{alpha:true,antialias:true,depth:true})) {
        label.textContent='当前设备无法启用 WebGL 动画';
        canvas.hidden=true;
        root.querySelector('.motion-controls').hidden=true;
        label.style.position='static';
        return;
      }
      view ||= renderer(canvas);
      paint();
      play(!reduced.matches);
    }
    function hide() {
      root.hidden=true;
      play(false);
    }
    toggle.addEventListener('click',()=>play(!running));
    speed.addEventListener('click',()=>{
      rate=rate===1 ? .5 : 1;
      speed.textContent=rate+'×';
      speed.setAttribute('aria-pressed',String(rate!==1));
    });
    slider.addEventListener('input',()=>{
      play(false);
      position=slider.valueAsNumber/1000;
      paint();
    });
    slider.addEventListener('pointerdown',()=>play(false));
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',()=>{ if(reduced.matches) play(false); });
    canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); play(false); });
    canvas.addEventListener('webglcontextrestored',()=>{
      view=renderer(canvas);
      if(!root.hidden) paint();
    });
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(root);
    return {show,hide};
  }
  M.renderer=renderer;
  M.player=player;
})();
