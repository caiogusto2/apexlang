(() => {
    const script = document.currentScript;
    if (!script?.src) return;

    const moduleUrl = new URL('./vendor/three.module.min.js', script.src);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = matchMedia('(min-width: 880px)');

    async function mount() {
        const art = document.querySelector('.finops-login-art');
        if (!art) return;

        // Keep the illustration outside the Universal Theme login card's containing block.
        document.body.prepend(art);
        const host = art.querySelector('.finops-login-scene');
        if (!host || !desktop.matches || reducedMotion.matches) return;

        try {
            const THREE = await import(moduleUrl.href);
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
            if (!context || !host.isConnected) return;

            const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
            renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
            const scene = new THREE.Scene();
            const group = new THREE.Group();
            scene.add(group);
            const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
            camera.position.set(8, 7, 13);
            camera.lookAt(0, 1.1, 0);
            scene.add(new THREE.HemisphereLight(0xd1ecff, 0x102747, 2.4));
            const light = new THREE.DirectionalLight(0x83aaff, 2.6);
            light.position.set(-4, 6, 6);
            scene.add(light);

            const base = new THREE.BoxGeometry(7.7, 0.22, 4.65);
            const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x143968, roughness: 0.46 });
            const stage = new THREE.Mesh(base, baseMaterial);
            group.add(stage);

            const heights = [1.25, 2.15, 3.18, 1.58, 2.62];
            const wire = new THREE.LineBasicMaterial({ color: 0x79d9fe, transparent: true, opacity: 0.45 });
            const colors = [0x205ec5, 0x2a7fe2, 0x54b7ed, 0x245ebe, 0x338ce6];
            heights.forEach((height, index) => {
                const geometry = new THREE.BoxGeometry(0.86, height, 1.12);
                const material = new THREE.MeshStandardMaterial({
                    color: colors[index], metalness: 0.18, roughness: 0.36,
                    transparent: true, opacity: 0.92
                });
                const bar = new THREE.Mesh(geometry, material);
                bar.position.set((index - 2) * 1.28, height / 2 + 0.12, index % 2 ? -0.42 : 0.4);
                bar.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), wire));
                group.add(bar);
            });

            const grid = new THREE.GridHelper(17, 17, 0x376bb7, 0x224673);
            grid.position.y = -0.16;
            grid.material.transparent = true;
            grid.material.opacity = 0.58;
            group.add(grid);

            function resize() {
                const { width, height } = host.getBoundingClientRect();
                if (width < 1 || height < 1) return;
                camera.aspect = width / height;
                camera.updateProjectionMatrix();
                renderer.setSize(width, height, false);
                renderer.render(scene, camera);
            }

            group.rotation.y = -0.15;
            host.appendChild(canvas);
            const observer = new ResizeObserver(resize);
            observer.observe(host);
            resize();
            host.classList.add('has-webgl');

            const start = performance.now();
            function frame(now) {
                const progress = Math.min((now - start) / 4200, 1);
                group.rotation.y = -0.15 + 0.3 * (1 - Math.cos(progress * Math.PI)) / 2;
                renderer.render(scene, camera);
                if (progress < 1 && !reducedMotion.matches) requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
            canvas.addEventListener('webglcontextlost', () => {
                observer.disconnect();
                host.classList.remove('has-webgl');
                canvas.remove();
            }, { once: true });
        } catch {
            // The CSS illustration is also the default on devices without WebGL.
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mount, { once: true });
    } else {
        mount();
    }
})();
