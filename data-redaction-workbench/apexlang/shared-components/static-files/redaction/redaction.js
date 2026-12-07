(function () {
    "use strict";

    apex.jQuery(function () {
        if (!document.getElementById("rdw")) return;

        const byId = (name) => document.getElementById("rdw-" + name);
        const owner = byId("owner");
        const target = byId("target");
        const column = byId("column");
        const mask = byId("mask");
        const status = byId("status");
        const apply = byId("apply");
        const create = byId("create");
        const scope = byId("scope");
        const principal = byId("principal");
        const toggle = byId("toggle");
        const deletePolicy = byId("delete");
        const confirm = byId("confirm");
        const preview = byId("preview-result");
        const dialog = byId("review");
        const textTypes = new Set(["VARCHAR2", "CHAR", "NVARCHAR2", "NCHAR"]);
        const supported = new Set([...textTypes, "NUMBER", "DATE", "TIMESTAMP", "BINARY_FLOAT", "BINARY_DOUBLE"]);
        let targets = [];
        let details;
        let pending;
        let selection = 0;
        let applying = false;

        function element(tag, text) {
            const node = document.createElement(tag);
            if (text !== undefined) node.textContent = text;
            return node;
        }

        function announce(text, problem = false) {
            status.textContent = text;
            status.classList.toggle("rdw-problem", problem);
        }

        async function request(action, settings = {}) {
            const result = await apex.server.process("REDACTION_REQUEST", {
                x01: action, x02: settings.target || "", x03: settings.column || "",
                x04: settings.mask || "", x05: settings.revision || "",
                x06: settings.scope || "", x07: settings.principal || ""
            }, {dataType: "json"});
            if (!result.ok) throw new Error(result.message);
            return result;
        }

        function activeObject() {
            return targets.find((entry) => String(entry.id) === target.value);
        }

        function updateEditor() {
            const type = details?.columns.find((entry) => entry.name === column.value)?.type;
            const hasMask = details?.policy?.columns?.some((entry) => entry.name === column.value);
            for (const option of mask.options) {
                if (option.value === "NONE") option.disabled = !hasMask;
                else if (option.value === "FULL") option.disabled = !supported.has(type);
                else option.disabled = !textTypes.has(type);
            }
            if (!mask.selectedOptions.length || mask.selectedOptions[0].disabled) {
                mask.value = [...mask.options].find((option) => !option.disabled)?.value || "";
            }
            const newPolicy = details?.policy && !details.policy.name;
            create.hidden = !newPolicy;
            create.disabled = applying || !details?.canCreate || !mask.value ||
                (scope.value !== "ALL" && !principal.value.trim());
            byId("new-scope").hidden = !newPolicy;
            byId("principal-label").hidden = scope.value === "ALL";
            apply.hidden = !details?.policy?.name;
            apply.disabled = applying || !details?.canApply || !mask.value;
            apply.textContent = mask.value === "NONE" ? "Review removal" : "Review change";
            byId("preview").disabled = !mask.value;
            toggle.hidden = !details?.policy?.name;
            toggle.disabled = applying || !details?.canApply;
            toggle.textContent = details?.policy?.enabled === "YES" ? "Disable policy" : "Enable policy";
            deletePolicy.hidden = toggle.hidden;
            deletePolicy.disabled = toggle.disabled;
        }

        function renderHistory(entries) {
            const panel = byId("history");
            panel.replaceChildren();
            byId("history-status").textContent = entries.length ? "Most recent changes" : "No recorded changes.";
            for (const entry of entries) {
                const item = element("details");
                item.append(element("summary", [entry.at, entry.actor, entry.action, entry.column, entry.status]
                    .filter(Boolean).join(" · ")));
                if (entry.detail) item.append(element("p", entry.detail));
                if (entry.previous) item.append(element("p", "Previous policy"),
                    element("pre", JSON.stringify(entry.previous, null, 2)));
                if (entry.resulting) item.append(element("p", "Resulting policy"),
                    element("pre", JSON.stringify(entry.resulting, null, 2)));
                panel.append(item);
            }
        }

        function renderDetails(result) {
            const policy = byId("policy");
            policy.replaceChildren();
            if (result.policy?.name) {
                const enabled = result.policy.enabled === "YES";
                const summary = element("p");
                summary.className = "rdw-policy-summary";
                const state = element("span", enabled ? "Enabled" : "Disabled");
                state.className = "rdw-policy-state";
                state.classList.toggle("rdw-disabled-state", !enabled);
                summary.append(element("strong", result.policy.name), state);
                policy.append(summary);
                if (result.policy.expression) {
                    const expression = element("code", result.policy.expression);
                    expression.className = "rdw-policy-expression";
                    policy.append(expression);
                }
            }
            byId("expression-note").textContent = result.policy?.name
                ? "Column changes keep the existing policy condition."
                : "Choose which sessions should receive the mask.";

            const masked = new Map((result.policy?.columns || []).map((entry) => [entry.name, entry]));
            const rows = byId("columns");
            rows.replaceChildren();
            const oldColumn = column.value;
            column.replaceChildren();
            for (const entry of result.columns) {
                const applied = masked.get(entry.name);
                const row = rows.insertRow();
                row.insertCell().textContent = entry.name;
                row.insertCell().textContent = entry.type;
                const maskCell = row.insertCell();
                if (applied?.function) {
                    const label = element("span", applied.function);
                    label.className = "rdw-mask-label";
                    maskCell.append(label);
                } else {
                    maskCell.textContent = result.policy ? "—" : "Unknown";
                }
                if (supported.has(entry.type) || applied) column.add(new Option(entry.name, entry.name));
            }
            if ([...column.options].some((option) => option.value === oldColumn)) column.value = oldColumn;
            renderHistory(result.history);
            updateEditor();
        }

        async function inspect() {
            const requestId = ++selection;
            const item = activeObject();
            details = undefined;
            updateEditor();
            byId("policy").replaceChildren();
            byId("columns").replaceChildren();
            column.replaceChildren();
            renderHistory([]);
            if (!item) {
                announce("No objects have been registered for this schema.");
                return;
            }
            byId("object").textContent = item.owner + "." + item.name;
            announce("Loading policy…");
            try {
                const result = await request("inspect", {target: item.id});
                if (requestId !== selection) return;
                details = result;
                renderDetails(result);
                if (result.missing.length) {
                    announce("Database policy changes unavailable. Missing: " + result.missing.join(", ") + ".", true);
                } else if (!result.operator) {
                    announce("Viewer access. A workspace administrator can apply changes.");
                } else if (!result.registered && result.policy?.name) {
                    announce("Inspection only. Register this object to edit its existing policy.");
                } else {
                    announce(result.policy.name ? "Policy loaded from Oracle." : "No policy configured.");
                }
            } catch (error) {
                if (requestId === selection) announce(error.message || "Could not read the object.", true);
            }
        }

        function selectSchema(preferred) {
            const match = preferred && targets.find((item) =>
                item.owner === preferred.owner && item.name === preferred.name);
            const current = match ? String(match.id) : target.value;
            target.replaceChildren(...targets.filter((entry) => entry.owner === owner.value)
                .map((entry) => new Option(entry.name, String(entry.id))));
            if ([...target.options].some((option) => option.value === current)) target.value = current;
            return inspect();
        }

        async function loadCatalog(preferred = activeObject()) {
            const previousOwner = owner.value;
            byId("refresh").disabled = true;
            try {
                const response = await request("catalog");
                targets = response.targets;
                owner.replaceChildren(...[...new Set(targets.map((entry) => entry.owner))]
                    .map((name) => new Option(name, name)));
                if ([...owner.options].some((option) => option.value === previousOwner)) owner.value = previousOwner;
                await selectSchema(preferred);
            } catch (error) {
                announce(error.message || "Could not load the object catalog.", true);
            } finally {
                byId("refresh").disabled = false;
            }
        }

        function review(action) {
            const item = activeObject();
            if (!item || applying || (action === "create" ? create.disabled : !details?.canApply)) return;
            const qualified = item.owner + "." + item.name;
            const deleting = action === "delete";
            byId("review-title").textContent = deleting ? "Delete policy" : "Review policy change";
            confirm.textContent = deleting ? "Delete in Oracle" : "Apply in Oracle";
            confirm.classList.toggle("rdw-danger", deleting);
            pending = {action, target: item.id, revision: details.revision};
            if (action === "create" || action === "apply") {
                pending.column = column.value;
                pending.mask = mask.value;
                let condition = "The existing policy condition and enabled state are preserved.";
                if (action === "create") {
                    pending.scope = scope.value;
                    pending.principal = principal.value.trim();
                    if (scope.value === "DB_USER") pending.principal = pending.principal.toUpperCase();
                    condition = scope.value === "ALL" ? "Applies to all non-exempt sessions."
                        : "Applies to non-exempt sessions for " + pending.principal + " (" +
                            scope.selectedOptions[0].textContent.toLowerCase() + ").";
                }
                byId("review-detail").textContent = (action === "create" ? "Create and enable a policy with " : "Apply ") +
                    mask.selectedOptions[0].textContent + " on " + qualified + "." + column.value + ". " + condition;
            } else if (action === "remove") {
                pending.column = column.value;
                byId("review-detail").textContent = "Remove the mask from " + qualified + "." + column.value +
                    ". Queries can return the original value for this column. The policy condition and other column masks are preserved.";
            } else if (deleting) {
                byId("review-detail").textContent = "Permanently delete " + details.policy.name + " from " + qualified +
                    "? This removes every column mask in this policy immediately. The table or view and its data are kept.";
            } else {
                byId("review-detail").textContent = (action === "enable" ? "Enable" : "Disable") +
                    " masking for all columns covered by the policy on " + qualified + ".";
            }
            dialog.showModal();
            if (deleting) byId("cancel").focus();
        }

        byId("preview").addEventListener("click", async () => {
            preview.hidden = false;
            const selectedMask = mask.value;
            try {
                const result = await request("preview", {mask: selectedMask});
                if (mask.value === selectedMask) preview.textContent = "Synthetic example: " + result.input + " → " + result.output;
            } catch (error) {
                preview.textContent = error.message || "Preview failed.";
            }
        });
        confirm.addEventListener("click", async () => {
            if (!pending || applying) return;
            const change = pending;
            const item = activeObject();
            dialog.close();
            applying = true;
            updateEditor();
            announce(change.action === "delete" ? "Deleting policy in Oracle…" : "Applying policy in Oracle…");
            try {
                const result = await request(change.action, change);
                if (target.value === String(change.target)) {
                    if (change.action === "create") await loadCatalog(item);
                    else await inspect();
                    const selected = activeObject();
                    if (selected?.owner === item.owner && selected.name === item.name && details) announce(result.message);
                }
            } catch (error) {
                if (target.value === String(change.target)) {
                    if (change.action === "create") await loadCatalog(item);
                    else await inspect();
                    const selected = activeObject();
                    if (selected?.owner === item.owner && selected.name === item.name) announce(error.message || "The change failed.", true);
                }
            } finally {
                applying = false;
                updateEditor();
            }
        });
        dialog.addEventListener("close", () => { pending = undefined; });
        byId("cancel").addEventListener("click", () => dialog.close());
        create.addEventListener("click", () => review("create"));
        scope.addEventListener("change", updateEditor);
        principal.addEventListener("input", updateEditor);
        apply.addEventListener("click", () => review(mask.value === "NONE" ? "remove" : "apply"));
        toggle.addEventListener("click", () => review(details?.policy?.enabled === "YES" ? "disable" : "enable"));
        deletePolicy.addEventListener("click", () => review("delete"));
        owner.addEventListener("change", () => selectSchema());
        target.addEventListener("change", inspect);
        column.addEventListener("change", () => {
            if (mask.value === "NONE") mask.value = "FULL";
            preview.hidden = true;
            updateEditor();
        });
        mask.addEventListener("change", () => {
            preview.hidden = true;
            updateEditor();
        });
        byId("refresh").addEventListener("click", () => loadCatalog());
        loadCatalog();
    });
}());
