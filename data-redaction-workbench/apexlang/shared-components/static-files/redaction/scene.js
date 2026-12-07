(function () {
    "use strict";

    const scriptUrl = document.currentScript?.src;
    if (!scriptUrl) return;
    const moduleUrl = new URL("../vendor/three.module.min.js", scriptUrl);

    async function mount() {
        const host = document.querySelector("[data-rdw-scene]");
        if (!host || !window.WebGL2RenderingContext) return;

        try {
            const three = await import(moduleUrl.href);
            renderScene(three, host);
        } catch {
            // The CSS backdrop remains in place when the 3D scene is unavailable.
        }
    }

    function renderScene(THREE, host) {
        const isHeader = host.dataset.rdwScene === "header";
        const motion = matchMedia("(prefers-reduced-motion: reduce)");
        const renderer = new THREE.WebGLRenderer({alpha: true, antialias: true});
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        host.append(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-5, 5, 3, -3, 0.1, 40);
        camera.position.set(7.5, 6.1, 9);
        camera.lookAt(0, 0.22, 0);

        const assembly = new THREE.Group();
        scene.add(assembly);

        const grid = new THREE.GridHelper(12, 24, 0x387982, 0x1f5662);
        grid.position.y = -0.17;
        grid.material.transparent = true;
        grid.material.opacity = 0.48;
        scene.add(grid);

        const body = new THREE.MeshBasicMaterial({color: 0x133940});
        const top = new THREE.MeshBasicMaterial({color: 0x20565f});
        const coreEdge = new THREE.LineBasicMaterial({color: 0x80fce6, transparent: true, opacity: 0.9});
        const nodeEdge = new THREE.LineBasicMaterial({color: 0x438894, transparent: true, opacity: 0.92});
        const tracks = new THREE.LineBasicMaterial({color: 0x45a6a4, transparent: true, opacity: 0.74});
        const dots = new THREE.MeshBasicMaterial({color: 0xf9c38e});
        const pulseMaterial = new THREE.MeshBasicMaterial({color: 0xa5fff0});
        const sparkGeometry = new THREE.SphereGeometry(0.035, 8, 6);

        function block(x, y, z, width, height, depth, edge) {
            const shape = new THREE.BoxGeometry(width, height, depth);
            const cube = new THREE.Mesh(shape, [body, body, top, body, body, body]);
            cube.position.set(x, y, z);
            cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(shape), edge));
            assembly.add(cube);
        }

        block(0, 0.04, 0, 2.44, 0.22, 2.44, nodeEdge);
        for (let level = 0; level < 3; level += 1) {
            block(0, 0.34 + level * 0.38, 0, 2.12, 0.21, 2.12, coreEdge);
        }

        const paths = [];
        const terminals = [
            {x: -3.2, z: -2.25, turnX: -2.25, turnZ: -0.72},
            {x: 2.9, z: -2.4, turnX: 1.95, turnZ: -0.65},
            {x: 3.15, z: 1.63, turnX: 1.85, turnZ: 0.64},
            {x: -2.35, z: 2.8, turnX: -1.65, turnZ: 0.86}
        ];
        for (const [index, node] of terminals.entries()) {
            block(node.x, 0.08, node.z, 0.72, 0.3, 0.72, nodeEdge);
            block(node.x, 0.32, node.z, 0.48, 0.11, 0.48, coreEdge);
            const points = [
                new THREE.Vector3(Math.sign(node.x) * 1.05, 0.08, node.turnZ),
                new THREE.Vector3(node.turnX, 0.08, node.turnZ),
                new THREE.Vector3(node.turnX, 0.08, node.z),
                new THREE.Vector3(node.x, 0.08, node.z)
            ];
            assembly.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), tracks));
            const connector = new THREE.Mesh(sparkGeometry, dots);
            connector.position.copy(points[1]);
            assembly.add(connector);
            const pulse = new THREE.Mesh(sparkGeometry, pulseMaterial);
            pulse.scale.setScalar(1.7);
            assembly.add(pulse);
            const path = new THREE.CurvePath();
            for (let i = 1; i < points.length; i += 1) {
                path.add(new THREE.LineCurve3(points[i - 1], points[i]));
            }
            paths.push({path, pulse, phase: index / terminals.length});
        }

        const starPositions = [];
        for (let i = 0; i < 75; i += 1) {
            const angle = i * 2.39996323;
            const radius = 1.8 + i / 19;
            starPositions.push(Math.cos(angle) * radius, -0.10, Math.sin(angle) * radius);
        }
        const stars = new THREE.BufferGeometry();
        stars.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
        scene.add(new THREE.Points(stars, new THREE.PointsMaterial({
            color: 0x80fce6, size: 0.025, transparent: true, opacity: 0.58
        })));

        let frame = 0;
        let lastPaint = 0;
        let visible = true;
        let stopped = false;

        function paint(time) {
            assembly.rotation.y = Math.sin(time / 6000) * 0.13;
            for (const {path, pulse, phase} of paths) {
                path.getPoint((time / 3400 + phase) % 1, pulse.position);
            }
            renderer.render(scene, camera);
        }

        function animate(time) {
            frame = 0;
            if (stopped || !visible || document.hidden || motion.matches) return;
            if (time - lastPaint >= 33) {
                paint(time);
                lastPaint = time;
            }
            frame = requestAnimationFrame(animate);
        }

        function syncAnimation() {
            if (!frame && !stopped && visible && !document.hidden && !motion.matches) {
                frame = requestAnimationFrame(animate);
            }
        }

        function resize() {
            const {width, height} = host.getBoundingClientRect();
            if (!width || !height || stopped) return;
            const aspect = width / height;
            const halfHeight = isHeader ? 2.2 : 4.2;
            const halfWidth = Math.max(3.9, halfHeight * aspect);
            camera.left = -halfWidth;
            camera.right = halfWidth;
            camera.top = halfWidth / aspect;
            camera.bottom = -camera.top;
            camera.updateProjectionMatrix();
            renderer.setSize(width, height, false);
            paint(motion.matches ? 0 : performance.now());
        }

        const sizeObserver = new ResizeObserver(resize);
        sizeObserver.observe(host);
        const viewObserver = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            syncAnimation();
        });
        viewObserver.observe(host);
        const onMotion = () => {
            if (motion.matches) paint(0);
            syncAnimation();
        };
        document.addEventListener("visibilitychange", syncAnimation);
        motion.addEventListener("change", onMotion);
        window.addEventListener("pagehide", (event) => {
            if (event.persisted) return;
            stopped = true;
            if (frame) cancelAnimationFrame(frame);
            document.removeEventListener("visibilitychange", syncAnimation);
            motion.removeEventListener("change", onMotion);
            sizeObserver.disconnect();
            viewObserver.disconnect();
            const resources = new Set();
            scene.traverse(({geometry, material}) => {
                if (geometry) resources.add(geometry);
                for (const item of Array.isArray(material) ? material : [material]) {
                    if (item) resources.add(item);
                }
            });
            for (const item of resources) item.dispose();
            renderer.dispose();
        });
        resize();
        syncAnimation();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mount, {once: true});
    } else {
        mount();
    }
}());
