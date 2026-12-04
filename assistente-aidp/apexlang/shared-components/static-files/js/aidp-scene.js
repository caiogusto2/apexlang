/* Decorative Three.js constellation. Chat functionality never depends on WebGL. */
(function () {
  'use strict';
  const script = document.currentScript;
  const moduleUrl = script ? new URL('vendor/three.module.js', script.src).href : null;
  function init(options) {
    const config = options || {};
    const root = document.getElementById(config.rootId || 'aidp-chat');
    const host = document.getElementById(config.hostId || 'agent-constellation');
    const toggle = document.getElementById(config.toggleId || 'agent-motion-toggle');
    if (!root || !host || !toggle || host.dataset.initialized || !moduleUrl) return;
    host.dataset.initialized = 'true';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = window.matchMedia('(max-width: 767px)').matches;
    let paused = reducedMotion.matches;
    let visible = true;
    let disposed = false;
    let contextLost = false;
    let raf = 0;
    let lastFrame = 0;
    let elapsed = 0;
    let energy = 0;
    let pointerX = 0, pointerY = 0;
    let renderer, scene, camera, group, pointsMaterial, lineMaterial;
    let resizeObserver, intersectionObserver, stateObserver;
    const resources = [];
    const canvas = host.querySelector('canvas');
    const frameInterval = 1000 / (mobile ? 24 : 30);

    function labelToggle() {
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.textContent = paused ? '▷ Ativar movimento' : 'Ⅱ Pausar movimento';
    }
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastFrame = 0;
    }
    function draw(time) {
      raf = 0;
      if (!renderer || disposed || paused || !visible || document.hidden || contextLost) return;
      raf = requestAnimationFrame(draw);
      if (lastFrame && time - lastFrame < frameInterval) return;
      const delta = lastFrame ? Math.min((time - lastFrame) / 1000, .1) : 0;
      lastFrame = time;
      const thinking = root.dataset.agentState === 'thinking';
      energy += ((thinking ? 1 : 0) - energy) * Math.min(1, delta * 3);
      elapsed += delta * (.16 + energy * .18);
      group.rotation.y = elapsed + pointerX * .16;
      group.rotation.x = .16 + Math.sin(elapsed * .7) * .1 + pointerY * .12;
      pointsMaterial.uniforms.uTime.value = elapsed;
      pointsMaterial.uniforms.uEnergy.value = energy;
      lineMaterial.opacity = .13 + energy * .08;
      renderer.render(scene, camera);
    }
    function start() {
      if (!raf && renderer && !disposed && !paused && visible && !document.hidden && !contextLost) {
        raf = requestAnimationFrame(draw);
      }
    }
    function still() {
      if (renderer && !disposed && !contextLost) renderer.render(scene, camera);
    }
    function resize() {
      if (!renderer || disposed) return;
      const rect = host.getBoundingClientRect();
      const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
      // Limit GPU work on high-DPI phones; rendering does not set layout size.
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      still();
    }
    function onToggle() {
      paused = !paused;
      labelToggle();
      if (paused) { stop(); still(); } else start();
    }
    function onMotionPreference(event) {
      paused = event.matches;
      labelToggle();
      if (paused) { stop(); still(); } else start();
    }
    function onVisibility() {
      if (document.hidden) stop(); else start();
    }
    function onPointer(event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      const rect = host.getBoundingClientRect();
      pointerX = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
      pointerY = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    }
    function onPointerLeave() { pointerX = 0; pointerY = 0; }
    function onContextLost(event) {
      event.preventDefault(); contextLost = true; stop(); host.dataset.scene = 'fallback';
    }
    function onContextRestored() {
      contextLost = false; host.dataset.scene = 'ready'; resize(); start();
    }
    function dispose() {
      if (disposed) return;
      disposed = true; stop();
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      if (stateObserver) stateObserver.disconnect();
      toggle.removeEventListener('click', onToggle);
      reducedMotion.removeEventListener('change', onMotionPreference);
      document.removeEventListener('visibilitychange', onVisibility);
      root.removeEventListener('pointermove', onPointer);
      root.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      resources.forEach(resource => resource.dispose());
      if (renderer) renderer.dispose();
    }
    function onPageHide(event) { if (event.persisted) stop(); else dispose(); }
    function onPageShow() { start(); }
    labelToggle();
    toggle.addEventListener('click', onToggle);
    reducedMotion.addEventListener('change', onMotionPreference);
    document.addEventListener('visibilitychange', onVisibility);
    root.addEventListener('pointermove', onPointer, { passive: true });
    root.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);

    import(moduleUrl).then(function (THREE) {
      if (disposed) return;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
        renderer.setClearColor(0x000000, 0);
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
        camera.position.z = 6.3;
        group = new THREE.Group();
        scene.add(group);
        const count = mobile ? 120 : 280;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const phases = new Float32Array(count);
        // A deterministic Fibonacci sphere with a small halo, no random flicker.
        for (let i = 0; i < count; i++) {
          const y = 1 - (i / (count - 1)) * 2;
          const radius = Math.sqrt(Math.max(0, 1 - y * y));
          const angle = i * Math.PI * (3 - Math.sqrt(5));
          const shell = i % 7 === 0 ? 1.21 : 1 + Math.sin(i * 7.23) * .055;
          positions[i * 3] = Math.cos(angle) * radius * 1.67 * shell;
          positions[i * 3 + 1] = y * 1.67 * shell;
          positions[i * 3 + 2] = Math.sin(angle) * radius * 1.67 * shell;
          const tint = i % 5 === 0 ? [0.65, 0.55, 1] : (i % 3 === 0 ? [.74, .97, 1] : [.2, .86, .83]);
          colors.set(tint, i * 3); phases[i] = i * .63;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
        pointsMaterial = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending,
          uniforms: { uTime: { value: 0 }, uEnergy: { value: 0 }, uSize: { value: mobile ? 6 : 7 } },
          vertexShader: `attribute float aPhase;
            uniform float uTime; uniform float uEnergy; uniform float uSize;
            varying vec3 vTint; varying float vGlow;
            void main() {
              vTint = color;
              vGlow = .72 + .28 * sin(aPhase + uTime * 1.8);
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_PointSize = uSize * (1.0 + uEnergy * .25) * (4.5 / -mvPosition.z);
              gl_Position = projectionMatrix * mvPosition;
            }`,
          fragmentShader: `varying vec3 vTint; varying float vGlow;
            void main() {
              float d = length(gl_PointCoord - vec2(.5));
              if (d > .5) discard;
              float alpha = (1.0 - smoothstep(.04, .5, d));
              gl_FragColor = vec4(vTint, alpha * vGlow);
            }`
        });
        group.add(new THREE.Points(geometry, pointsMaterial));
        const edges = [];
        // Build connections once, rather than doing a quadratic search per frame.
        for (let i = 0; i < count; i++) {
          let connections = 0;
          for (let j = i + 1; j < count && connections < 3; j++) {
            const dx = positions[i*3]-positions[j*3], dy = positions[i*3+1]-positions[j*3+1], dz = positions[i*3+2]-positions[j*3+2];
            if (dx*dx+dy*dy+dz*dz < (mobile ? .7 : .38)) {
              edges.push(...positions.slice(i*3, i*3+3), ...positions.slice(j*3, j*3+3)); connections++;
            }
          }
        }
        const linesGeometry = new THREE.BufferGeometry();
        linesGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(edges), 3));
        lineMaterial = new THREE.LineBasicMaterial({ color: 0x58d9df, transparent: true, opacity: .13, depthWrite: false, blending: THREE.AdditiveBlending });
        group.add(new THREE.LineSegments(linesGeometry, lineMaterial));
        resources.push(geometry, pointsMaterial, linesGeometry, lineMaterial);
        group.rotation.z = -.24;
        canvas.addEventListener('webglcontextlost', onContextLost);
        canvas.addEventListener('webglcontextrestored', onContextRestored);
        resize();
        if (window.ResizeObserver) { resizeObserver = new ResizeObserver(resize); resizeObserver.observe(host); }
        else window.addEventListener('resize', resize);
        if (window.IntersectionObserver) {
          intersectionObserver = new IntersectionObserver(function (entries) {
            visible = entries[0].isIntersecting;
            if (visible) start(); else stop();
          });
          intersectionObserver.observe(host);
        }
        stateObserver = new MutationObserver(function () {
          root.dataset.agentState === 'thinking' ? host.classList.add('is-thinking') : host.classList.remove('is-thinking');
        });
        stateObserver.observe(root, { attributes: true, attributeFilter: ['data-agent-state'] });
        host.dataset.scene = 'ready';
        start();
      } catch (_error) {
        dispose(); host.dataset.scene = 'fallback'; toggle.hidden = true;
      }
    }).catch(function () {
      dispose(); host.dataset.scene = 'fallback'; toggle.hidden = true;
    });
  }
  window.aidpScene = { init: init };
})();
