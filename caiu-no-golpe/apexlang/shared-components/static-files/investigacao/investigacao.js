apex.jQuery(function () {
    "use strict";
    const toolbar = document.querySelector(".cng-toolbar");
    if (!toolbar) return;

    const graphs = new Map([
        ["finance", document.querySelector(".cng-finance")],
        ["social", document.querySelector(".cng-social")]
    ].filter(([, region]) => region));
    const empty = document.querySelector(".cng-empty");
    if (empty) empty.hidden = graphs.size > 0;
    if (!graphs.size) return;
    toolbar.hidden = false;

    const filters = toolbar.querySelector(".cng-filters");
    const buttons = [...filters.querySelectorAll("[data-cng-layer]")];
    const description = toolbar.querySelector("#cng-layer-description");
    const messages = {
        all: "As duas redes da mesma consulta.",
        finance: "Transferências entre contas bancárias.",
        social: "Vínculos de seguidores entre perfis."
    };

    function selectLayer(selected) {
        for (const [layer, region] of graphs) {
            region.classList.toggle("cng-filtered", selected !== "all" && layer !== selected);
        }
        for (const button of buttons) {
            button.setAttribute("aria-pressed", String(button.dataset.cngLayer === selected));
        }
        description.textContent = messages[selected];
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    }

    for (const button of buttons) {
        const layer = button.dataset.cngLayer;
        button.hidden = layer !== "all" && !graphs.has(layer);
        button.addEventListener("click", () => selectLayer(layer));
    }
    filters.hidden = graphs.size < 2;
    selectLayer(graphs.keys().next().value);
});
