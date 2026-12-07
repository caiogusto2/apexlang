function initializeGVT(regionId, containerId, ajaxId, pagination, templateSettings, templateStyles, settings, styles, vertexLabel, edgeLabel, display, expand, fetchActions, persist, customHeight, updateGraphData, modesOptions, explorationOptions, pageItems, ruleBasedStyles, baseStyles, smartGroups, evolutionSettings, settingsThroughUi) {
  function paginate(start, size) {
    return new Promise((resolve, reject) => {
      apex.server.plugin(
        ajaxId, {
        x01: start,
        x02: size,
        pageItems: pageItems
      }, {
        success: (graph) => {
          if (graph.vertices == null && graph.edges == null) {
            console.error("Pagination returned no rows. Please make sure Attributes -> PaginationPresent is turned on/off as required, in the GVT plugin instance within APEX.")
          } else {
            if (graph.edges != null) {
              graph.edges.forEach((e, i) => {
                e.id = (e.id == undefined) ? i : e.id;
              });
            }
            resolve(graph);
          }
        },
        error: (e) => {
          console.error(e);
          reject(e);
        },
        dataType: 'json'
      }
      );
    });
  }

  function parse(attribute) {
    if (attribute) {
      try {
        return JSON.parse(attribute);
      }
      catch (e) {
        console.error(e);
      }
    }
    return {};
  }

  const target = document.getElementById(containerId);
  const numericHeight = Number(customHeight);
  if (numericHeight) {
    target.style.height = numericHeight + 'px';
  } else {
    target.style.height = '400px';
  }

  target.addEventListener('click', (e) => {
    e.preventDefault();
  });

  const flags = new Set(display.split(':'));
  const modesOptionsFlags = new Set(modesOptions.split(':'));
  const explorationOptionsFlags = new Set(explorationOptions.split(':'));
  const ALL_MODES_OPTIONS = ['interaction', 'fitToScreen', 'sticky', 'evolution'];
  const ALL_EXPLORATION_OPTIONS = ['expand', 'focus', 'group', 'ungroup', 'drop', 'undo', 'redo', 'reset'];

  function getDisabledFeatures(allOptions, enabledOptions) {
    return Object.fromEntries(allOptions.filter(option => !enabledOptions.has(option)).map(option => [option, false]));
  }

  const AsyncFunction = async function () { }.constructor;

  var useLegacyAPI = false;

  if ('filters' in parse(settings) || (styles && styles.length > 0) || 'filters' in parse(templateSettings) || (templateStyles && templateStyles.length > 0)) {
    useLegacyAPI = true;
  }

  function processSettings() {
    if (useLegacyAPI) {
      settings = {
        ...parse(templateSettings),
        ...parse(settings),
        ...(smartGroups && smartGroups.length > 0 && { smartGroups: parse(smartGroups) }),
        ...(evolutionSettings && evolutionSettings.length > 0 && { evolution: parse(evolutionSettings) }),
        ...parse(settingsThroughUi)
      };
    } else {
      settings = {
        ...parse(templateSettings),
        ...parse(settings),
        ruleBasedStyles: ruleBasedStyles && ruleBasedStyles.length > 0 ? parse(ruleBasedStyles) : [],
        ...(baseStyles && baseStyles.length > 0 && { baseStyles: parse(baseStyles) }),
        ...(smartGroups && smartGroups.length > 0 && { smartGroups: parse(smartGroups) }),
        ...(evolutionSettings && evolutionSettings.length > 0 && { evolution: parse(evolutionSettings) }),
        ...parse(settingsThroughUi)
      };
      if ((vertexLabel?.trim()?.length ?? 0) > 0) {
        _.set(settings, "baseStyles.vertex.label", `\${properties.${vertexLabel}}`);
      }
      if ((edgeLabel?.trim()?.length ?? 0) > 0) {
        _.set(settings, "baseStyles.edge.label", `\${properties.${edgeLabel}}`);
      }
    }
    return settings;
  }

  var props = {
    settings: processSettings(),
    featureFlags: {
      exploration: flags.has('exploration') ? getDisabledFeatures(ALL_EXPLORATION_OPTIONS, explorationOptionsFlags) : false,
      modes: flags.has('modes') ? getDisabledFeatures(ALL_MODES_OPTIONS, modesOptionsFlags) : false,
      pagination
    },
    paginate,
    expand: expand && AsyncFunction('ids', expand),
    fetchActions: AsyncFunction(fetchActions),
    persist: AsyncFunction("action", persist),
    updateGraphData: AsyncFunction('vertices', 'edges', updateGraphData)
  };

  var self = new GraphVisualization({
    target,
    props
  });


  for (const type of ['graph', 'selection']) {
    self.$on(type, (e) => {
      apex.event.trigger(target, type, e.detail);
    });
  }

  function refresh() {
    self.$destroy();

    self = new GraphVisualization({
      target,
      props
    });
  }

  apex.region.create(regionId, { self, refresh });
}