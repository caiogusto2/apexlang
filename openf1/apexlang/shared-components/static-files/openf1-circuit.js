(() => {
  const moduleUrl = new URL("./three/three.module.min.js", document.currentScript.src);
  const raceLinkSelector = "a.a-CardView-fullLink";

  function projectGeometry(geometry) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    if (!["Polygon", "MultiPolygon"].includes(geometry.type) || !polygons.length) return null;

    const coordinates = polygons.flat(2);
    const [longitude, latitude] = coordinates[0];
    const longitudeScale = Math.cos(latitude * Math.PI / 180);
    const projected = polygons.map(polygon => polygon.map(ring => ring.map(([lon, lat]) => [
      (lon - longitude) * longitudeScale, latitude - lat
    ])));
    const points = projected.flat(2);
    const xs = points.map(point => point[0]);
    const zs = points.map(point => point[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const size = Math.max(maxX - minX, maxZ - minZ);
    if (!(size > 0)) return null;

    const scale = 7.8 / size;
    return {
      width: (maxX - minX) * scale,
      depth: (maxZ - minZ) * scale,
      polygons: projected.map(polygon => polygon.map(ring => ring.map(([x, z]) => [
        (x - (minX + maxX) / 2) * scale,
        (z - (minZ + maxZ) / 2) * scale
      ])))
    };
  }

  function drawFlat(canvas, track) {
    const scale = Math.min((canvas.parentElement.clientWidth || 1) / (track.width + 1.6),
      (canvas.parentElement.clientHeight || 1) / (track.depth + 1.6));
    const density = Math.min(devicePixelRatio, 2);
    canvas.width = (canvas.parentElement.clientWidth || 1) * density;
    canvas.height = (canvas.parentElement.clientHeight || 1) * density;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.translate(canvas.width / 2, canvas.height / 2);
    context.scale(scale * density, scale * density);
    context.lineJoin = "round";
    context.beginPath();
    context.roundRect(-track.width / 2 - .55, -track.depth / 2 - .55,
      track.width + 1.1, track.depth + 1.1, .45);
    context.fillStyle = "#767b56";
    context.fill();

    context.beginPath();
    for (const polygon of track.polygons) {
      for (const ring of polygon) {
        ring.forEach(([x, z], index) => index ? context.lineTo(x, z) : context.moveTo(x, z));
        context.closePath();
      }
    }
    context.fillStyle = "#50583c";
    context.fill("evenodd");
    for (const [width, color] of [[.27, "#e5d8c2"], [.18, "#333532"], [.026, "#b83743"]]) {
      context.lineWidth = width;
      context.strokeStyle = color;
      context.stroke();
    }
  }

  function createScene(THREE, canvas, useFlat) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-7, 7, 5, -5, .1, 80);
    camera.position.set(-5.8, 12, 9.6);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xfff0d5, 0x646345, 2));
    const sun = new THREE.DirectionalLight(0xfff0d7, 2.9);
    sun.position.set(-4, 9, -4);
    scene.add(sun);

    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = textureCanvas.height = 128;
    const context = textureCanvas.getContext("2d");
    const pixels = context.createImageData(128, 128);
    let seed = 87;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const shade = 140 + (seed >>> 24) % 100;
      pixels.data.set([shade, shade, shade, 255], i);
    }
    context.putImageData(pixels, 0, 0);
    const terrain = new THREE.CanvasTexture(textureCanvas);
    terrain.colorSpace = THREE.SRGBColorSpace;
    terrain.wrapS = terrain.wrapT = THREE.RepeatWrapping;
    terrain.repeat.set(.55, .55);

    const materials = {
      base: new THREE.MeshStandardMaterial({ color: 0x3b3830, roughness: .84 }),
      grass: new THREE.MeshStandardMaterial({ color: 0x66734a, map: terrain, roughness: .96 }),
      field: new THREE.MeshStandardMaterial({ color: 0x7d8053, map: terrain, roughness: .95, side: THREE.DoubleSide }),
      kerb: new THREE.MeshStandardMaterial({ color: 0xe7dbc9, roughness: .77, side: THREE.DoubleSide }),
      road: new THREE.MeshStandardMaterial({ color: 0x373938, roughness: .92, side: THREE.DoubleSide }),
      outline: new THREE.MeshStandardMaterial({ color: 0xad2638, roughness: .7, side: THREE.DoubleSide })
    };

    let model;
    let projectedWidth;
    let projectedHeight;
    const view = new THREE.Matrix4();
    camera.updateMatrixWorld();
    view.copy(camera.matrixWorldInverse);

    function addMesh(geometry, material, y = 0, rotate = false) {
      const mesh = new THREE.Mesh(geometry, material);
      if (rotate) mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      model.add(mesh);
    }

    function addTrackRibbon(ring, width, height, material) {
      const points = ring.slice(0, -1);
      if (points.length < 3) return;
      const positions = [];
      const indices = [];
      points.forEach(([x, z], i) => {
        const previous = points[(i + points.length - 1) % points.length];
        const next = points[(i + 1) % points.length];
        const dx = next[0] - previous[0];
        const dz = next[1] - previous[1];
        const length = Math.hypot(dx, dz) || 1;
        const offsetX = dz / length * width / 2;
        const offsetZ = -dx / length * width / 2;
        positions.push(x - offsetX, height, z - offsetZ, x + offsetX, height, z + offsetZ);
        const a = i * 2;
        const b = (a + 2) % (points.length * 2);
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      addMesh(geometry, material);
    }

    function resize() {
      const width = canvas.parentElement.clientWidth;
      const height = canvas.parentElement.clientHeight;
      if (!width || !height || !model) return;
      const aspect = width / height;
      const size = Math.max(projectedHeight / 2, projectedWidth / (aspect * 2)) * 1.12;
      camera.left = -size * aspect;
      camera.right = size * aspect;
      camera.top = size;
      camera.bottom = -size;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    }

    function render(track) {
      if (model) {
        model.traverse(object => object.geometry?.dispose());
        scene.remove(model);
      }
      model = new THREE.Group();
      const halfWidth = track.width / 2 + .65;
      const halfDepth = track.depth / 2 + .65;
      const radius = Math.min(.72, halfWidth / 2, halfDepth / 2);
      const base = new THREE.Shape();
      base.moveTo(-halfWidth + radius, -halfDepth);
      base.lineTo(halfWidth - radius, -halfDepth);
      base.quadraticCurveTo(halfWidth, -halfDepth, halfWidth, -halfDepth + radius);
      base.lineTo(halfWidth, halfDepth - radius);
      base.quadraticCurveTo(halfWidth, halfDepth, halfWidth - radius, halfDepth);
      base.lineTo(-halfWidth + radius, halfDepth);
      base.quadraticCurveTo(-halfWidth, halfDepth, -halfWidth, halfDepth - radius);
      base.lineTo(-halfWidth, -halfDepth + radius);
      base.quadraticCurveTo(-halfWidth, -halfDepth, -halfWidth + radius, -halfDepth);
      addMesh(new THREE.ExtrudeGeometry(base, {
        depth: .39, bevelEnabled: true, bevelSegments: 3, bevelSize: .11, bevelThickness: .08
      }), materials.base, -.66, true);
      addMesh(new THREE.ShapeGeometry(base), materials.grass, -.14, true);

      const asPath = ring => ring.map(([x, z]) => new THREE.Vector2(x, -z));
      for (const [outer, ...holes] of track.polygons) {
        const shape = new THREE.Shape(asPath(outer));
        shape.holes = holes.map(ring => new THREE.Path(asPath(ring)));
        addMesh(new THREE.ShapeGeometry(shape), materials.field, -.122, true);
        addTrackRibbon(outer, .27, -.11, materials.kerb);
        addTrackRibbon(outer, .21, -.098, materials.road);
        addTrackRibbon(outer, .028, -.09, materials.outline);
      }
      scene.add(model);

      const depth = halfDepth + .15;
      const width = halfWidth + .15;
      const bounds = new THREE.Box3();
      for (const x of [-width, width]) {
        for (const z of [-depth, depth]) {
          for (const y of [-.65, .1]) bounds.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(view));
        }
      }
      const extent = bounds.getSize(new THREE.Vector3());
      projectedWidth = extent.x;
      projectedHeight = extent.y;
      resize();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement);
    canvas.addEventListener("webglcontextlost", () => {
      observer.disconnect();
      renderer.dispose();
      useFlat();
    }, { once: true });
    return render;
  }

  function mount() {
    const calendar = document.querySelector("#race_cards");
    const circuitPanel = document.querySelector("#race-preview");
    const preview = circuitPanel?.querySelector(".grid-preview");
    if (!calendar || !preview) return;

    const title = preview.querySelector("#openf1-selected");
    const race = preview.querySelector(".grid-preview-race-name");
    const flag = preview.querySelector(".grid-preview-race .openf1-country-flag");
    const status = preview.querySelector(".grid-preview-status");
    const details = preview.querySelector(".grid-preview-link");
    const history = circuitPanel.querySelector(".grid-history");
    const historyText = history.querySelector(".grid-history-text");
    const webgl = preview.querySelector("[data-grid-webgl]");
    const flat = preview.querySelector("[data-grid-flat]");
    const headings = document.createElement("div");
    headings.className = "grid-table-heading";
    headings.setAttribute("aria-hidden", "true");
    for (const label of ["Etapa", "Grande Prêmio", "Circuito"]) {
      const column = document.createElement("span");
      column.textContent = label;
      headings.append(column);
    }
    calendar.prepend(headings);
    const cache = new Map();
    let selectedLink;
    let selection = 0;
    let currentTrack;
    let resizeFlat;
    let renderer;

    function showHistory(text) {
      const fullText = text?.trim() || "";
      historyText.textContent = fullText;
      history.hidden = !fullText;
    }

    function useFlat() {
      renderer = Promise.resolve(null);
      webgl.hidden = true;
      flat.hidden = false;
      if (currentTrack) drawFlat(flat, currentTrack);
      if (!resizeFlat) {
        resizeFlat = new ResizeObserver(() => {
          if (currentTrack && !flat.hidden) drawFlat(flat, currentTrack);
        });
        resizeFlat.observe(flat.parentElement);
      }
    }

    async function select(link) {
      const card = link.closest(".a-CardView-item");
      const circuit = card?.querySelector(".a-CardView-headerBody [data-circuit-id]");
      const key = circuit?.dataset.circuitId;
      if (!/^\d+$/.test(key || "")) return false;

      const request = ++selection;
      selectedLink?.removeAttribute("aria-current");
      selectedLink = link;
      selectedLink.setAttribute("aria-current", "true");
      title.textContent = circuit.textContent.trim();
      const raceName = card.querySelector(".a-CardView-headerBody .race-name");
      race.textContent = raceName?.textContent.trim() || "";
      const flagClass = raceName?.dataset.flag;
      flag.className = "openf1-country-flag";
      if (/^fa-flag-[a-z]{2}$/.test(flagClass || "")) {
        flag.classList.add(flagClass);
        flag.setAttribute("aria-label", raceName.dataset.country);
      } else {
        flag.removeAttribute("aria-label");
      }
      details.href = link.href;
      details.hidden = false;
      showHistory("");
      currentTrack = null;
      webgl.hidden = flat.hidden = true;
      status.textContent = "Carregando circuito…";

      try {
        const cacheKey = `${apex.item("P1_RADIO").getValue()}:${key}`;
        if (!cache.has(cacheKey)) {
          const load = Promise.resolve(apex.server.process("CIRCUIT_GEOMETRY", { x01: key, pageItems: "#P1_RADIO" }))
            .catch(error => {
              cache.delete(cacheKey);
              throw error;
            });
          cache.set(cacheKey, load);
        }

        const circuitData = await cache.get(cacheKey);
        if (request !== selection) return true;
        showHistory(circuitData.history);
        const track = circuitData.geometry ? projectGeometry(JSON.parse(circuitData.geometry)) : null;
        if (!track) {
          status.textContent = "Traçado indisponível para este circuito.";
          return true;
        }

        currentTrack = track;
        renderer ??= window.WebGL2RenderingContext
          ? import(moduleUrl.href).then(THREE => createScene(THREE, webgl, useFlat)).catch(() => null)
          : Promise.resolve(null);
        const draw = await renderer;
        if (request !== selection) return true;
        if (draw) {
          webgl.hidden = false;
          draw(track);
        } else {
          useFlat();
        }
        status.textContent = "";
      } catch {
        if (request === selection) {
          webgl.hidden = flat.hidden = true;
          status.textContent = "Não foi possível carregar o traçado.";
        }
      }
      return true;
    }

    function selectFirst() {
      if (selectedLink?.isConnected) return;
      const first = calendar.querySelector(raceLinkSelector);
      if (first) {
        select(first);
      } else if (selectedLink) {
        ++selection;
        selectedLink = null;
        showHistory("");
      }
    }

    function activate(event) {
      const link = event.target.closest(raceLinkSelector);
      if (!link || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!link.closest(".a-CardView-item")?.querySelector("[data-circuit-id]")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (link !== selectedLink) select(link);
    }

    calendar.addEventListener("click", activate, true);
    calendar.addEventListener("keydown", event => {
      if (event.key === " ") activate(event);
    }, true);
    const observer = new MutationObserver(selectFirst);
    observer.observe(calendar, { childList: true, subtree: true });
    selectFirst();
  }

  apex.jQuery(mount);
})();
