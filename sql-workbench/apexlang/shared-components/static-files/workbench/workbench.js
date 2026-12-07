(function () {
    "use strict";

    apex.jQuery(function () {
        if (!document.getElementById("sql-workbench")) return;

        const byId = (name) => document.getElementById("wb-" + name);
        const editor = byId("sql");
        const results = byId("grid");
        const status = byId("result-status");
        const execute = byId("run");
        const download = byId("export");
        const history = byId("history");
        const details = byId("details-card");
        const preview = byId("preview");
        const objectsList = byId("objects");
        const ownerFilter = byId("owner");
        const typeFilter = byId("type");
        const nameFilter = byId("find");
        const refresh = byId("refresh");
        const objectStatus = byId("object-status");
        const examples = [
            "select user as schema_name,\n       current_timestamp as database_time\nfrom dual;",
            "select object_type, count(*) as objects\nfrom user_objects\nwhere subobject_name is null\ngroup by object_type\norder by object_type;",
            "with days as (\n  select trunc(sysdate) + level - 1 as calendar_day\n  from dual connect by level <= 7\n)\nselect calendar_day from days order by calendar_day;"
        ];
        const previewTypes = new Set(["TABLE", "VIEW", "MATERIALIZED VIEW"]);
        const ownTypes = ["FUNCTION", "INDEX", "MATERIALIZED VIEW", "PACKAGE", "PROCEDURE",
            "SEQUENCE", "SYNONYM", "TABLE", "TRIGGER", "TYPE", "VIEW"];
        const recent = [];
        let example = 0;
        let schema;
        let objectRequest = 0;
        let searchTimer;
        let selected = null;
        let selectionRequest = 0;
        let output = null;
        let running = false;

        function element(tag, content, className) {
            const node = document.createElement(tag);
            if (content !== undefined) node.textContent = content;
            if (className) node.className = className;
            return node;
        }

        async function request(action, value, type, owner) {
            const result = await apex.server.process("WORKBENCH_REQUEST", {
                x01: action, x02: value || "", x03: type || "", x04: owner || ""
            }, {dataType: "json"});
            if (!result.ok) throw new Error(result.message || "The request could not be completed.");
            return result;
        }

        function showStatus(node, message, error = false) {
            node.textContent = message;
            node.classList.toggle("wb-error", error);
        }

        function showTable(target, headers, rows) {
            const table = element("table");
            const head = table.createTHead().insertRow();
            for (const header of headers) {
                const cell = element("th", header);
                cell.scope = "col";
                head.append(cell);
            }
            const body = table.createTBody();
            for (const values of rows) {
                const row = body.insertRow();
                for (const value of values) {
                    row.append(value === null
                        ? element("td", "NULL", "wb-null")
                        : element("td", value));
                }
            }
            target.replaceChildren(table);
            target.hidden = false;
        }

        function remember(sql) {
            const index = recent.indexOf(sql);
            if (index >= 0) recent.splice(index, 1);
            recent.unshift(sql);
            recent.splice(10);
            history.replaceChildren(new Option("Choose a query", ""));
            recent.forEach((query, i) => history.add(new Option(
                query.replace(/\s+/g, " ").slice(0, 75), String(i)
            )));
            history.disabled = false;
        }

        async function run(sql = editor.value.trim()) {
            if (!sql || running) return;
            running = true;
            execute.disabled = true;
            download.disabled = true;
            preview.disabled = true;
            output = null;
            results.hidden = true;
            results.replaceChildren();
            showStatus(status, "Running query…");
            try {
                const result = await request("run", sql);
                showTable(results, result.columns, result.rows);
                output = result;
                remember(sql);
                download.disabled = false;
                const count = result.rows.length;
                const rows = count === 1 ? "1 row" : count + " rows";
                showStatus(status, (result.limited ? "First " : "") + rows + " · " + result.milliseconds + " ms" +
                    (result.limited ? " · 100-row limit" : ""));
            } catch (error) {
                showStatus(status, error instanceof Error ? error.message : "Query failed. Try again.", true);
            } finally {
                running = false;
                execute.disabled = false;
                preview.disabled = false;
            }
        }

        function renderObjects(objects, limited) {
            objectsList.replaceChildren();
            const count = objects.length;
            showStatus(objectStatus, limited
                ? "First " + count + " objects · refine your search"
                : count + (count === 1 ? " object" : " objects"));

            let previousType;
            for (const item of objects) {
                if (item.type !== previousType) {
                    objectsList.append(element("li", item.type, "wb-type-heading"));
                    previousType = item.type;
                }
                const row = element("li");
                const button = element("button", item.name, "wb-object-button");
                button.type = "button";
                button.dataset.objectType = item.type;
                button.dataset.owner = item.owner;
                button.title = item.owner + "." + item.name + (item.status === "INVALID" ? " · Invalid" : "");
                button.setAttribute("aria-pressed", String(
                    selected?.owner === item.owner && selected.name === item.name && selected.type === item.type
                ));
                button.addEventListener("click", () => inspect(item));
                row.append(button);
                objectsList.append(row);
            }
        }

        function setObjectTypes(owner) {
            const lastType = typeFilter.value;
            const types = owner === schema ? ownTypes : [...previewTypes].sort();
            typeFilter.replaceChildren(new Option("All object types", ""));
            for (const type of types) typeFilter.add(new Option(type, type));
            if (types.includes(lastType)) typeFilter.value = lastType;
        }

        function closeDetails() {
            ++selectionRequest;
            details.hidden = true;
            selected = null;
            for (const button of objectsList.querySelectorAll("button")) {
                button.setAttribute("aria-pressed", "false");
            }
        }

        async function loadObjects(delay = 0) {
            const current = ++objectRequest;
            clearTimeout(searchTimer);
            if (delay) {
                searchTimer = setTimeout(() => loadObjects(), delay);
                return;
            }

            const owner = ownerFilter.value;
            refresh.disabled = true;
            showStatus(objectStatus, "Loading objects…");
            try {
                const data = await request("objects", nameFilter.value.trim(), typeFilter.value, owner);
                if (current !== objectRequest) return;
                schema = data.schema;
                byId("schema").textContent = schema;
                ownerFilter.replaceChildren(...data.schemas.map((name) => new Option(name, name)));
                ownerFilter.value = data.owner;
                ownerFilter.disabled = false;
                setObjectTypes(data.owner);
                if (selected?.owner && selected.owner !== data.owner) closeDetails();
                renderObjects(data.objects, data.limited);
            } catch (error) {
                if (current === objectRequest) {
                    showStatus(objectStatus, error.message || "Could not load objects.", true);
                }
            } finally {
                if (current === objectRequest) refresh.disabled = false;
            }
        }

        async function inspect(item) {
            const current = ++selectionRequest;
            selected = item;
            for (const button of objectsList.querySelectorAll("button")) {
                const active = button.textContent === item.name &&
                    button.dataset.objectType === item.type && button.dataset.owner === item.owner;
                button.setAttribute("aria-pressed", String(active));
            }
            details.hidden = false;
            byId("object-heading").textContent = item.owner + "." + item.name;
            byId("object-kind").textContent = item.type + " · " + item.status;
            byId("columns").hidden = true;
            byId("ddl-container").hidden = true;
            preview.hidden = true;
            showStatus(byId("detail-status"), "Loading object details…");
            try {
                const data = await request("inspect", item.name, item.type, item.owner);
                if (current !== selectionRequest) return;
                if (data.columns.length) {
                    showTable(byId("columns"), ["Column", "Data type", "Bytes", "Nullable"],
                        data.columns.map((column) => [column.name, column.type, column.length, column.nullable]));
                }
                byId("ddl").textContent = (data.ddl || "").trim();
                byId("ddl-container").open = !data.columns.length;
                byId("ddl-container").hidden = !data.ddl;
                preview.hidden = !previewTypes.has(item.type);
                showStatus(byId("detail-status"), item.owner !== schema ? "DDL is available for objects in " + schema + "." : "");
            } catch (error) {
                if (current === selectionRequest) {
                    showStatus(byId("detail-status"), error.message || "Could not load object details.", true);
                }
            }
        }

        function quoteIdentifier(value) {
            return '"' + value.replaceAll('"', '""') + '"';
        }

        function csvValue(value) {
            let text = value === null ? "" : String(value);
            if (/^[\x00-\x20]*[=+@-]/.test(text) && !/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text)) {
                text = "'" + text;
            }
            return '"' + text.replaceAll('"', '""') + '"';
        }

        download.addEventListener("click", () => {
            if (!output) return;
            const csv = [output.columns, ...output.rows].map((row) => row.map(csvValue).join(",")).join("\r\n");
            const url = URL.createObjectURL(new Blob(["\uFEFF", csv], {type: "text/csv;charset=utf-8"}));
            const link = element("a");
            link.href = url;
            link.download = "sql-workbench.csv";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
        preview.addEventListener("click", () => {
            if (!selected || !previewTypes.has(selected.type)) return;
            editor.value = "select *\nfrom " + quoteIdentifier(selected.owner) + "." + quoteIdentifier(selected.name) + ";";
            run();
        });
        byId("close-details").addEventListener("click", () => {
            const button = objectsList.querySelector('[aria-pressed="true"]');
            closeDetails();
            (button || nameFilter).focus();
        });
        byId("example").addEventListener("click", () => {
            example = (example + 1) % examples.length;
            editor.value = examples[example];
            editor.focus();
        });
        execute.addEventListener("click", () => run());
        editor.addEventListener("keydown", (event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                run();
            }
        });
        history.addEventListener("change", () => {
            if (history.value !== "") editor.value = recent[Number(history.value)];
            editor.focus();
        });
        ownerFilter.addEventListener("change", () => {
            closeDetails();
            objectsList.replaceChildren();
            typeFilter.value = "";
            setObjectTypes(ownerFilter.value);
            loadObjects();
        });
        nameFilter.addEventListener("input", () => loadObjects(200));
        typeFilter.addEventListener("change", () => loadObjects());
        refresh.addEventListener("click", () => loadObjects());
        loadObjects();
    });
}());
