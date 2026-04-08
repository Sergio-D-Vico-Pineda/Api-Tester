document.addEventListener('DOMContentLoaded', () => {
    // --- State and DOM Elements ---
    const requestForm = document.getElementById('request-form');
    const methodSelect = document.getElementById('method-select');
    const urlInput = document.getElementById('url-input');
    const responseSection = document.getElementById('response-section');
    const emptyState = document.getElementById('empty-state');

    // Options Elements
    const optMode = document.getElementById('opt-mode');
    const optCredentials = document.getElementById('opt-credentials');
    const optCache = document.getElementById('opt-cache');
    const optRedirect = document.getElementById('opt-redirect');
    const optReferrer = document.getElementById('opt-referrer');
    const optIntegrity = document.getElementById('opt-integrity');
    const optKeepalive = document.getElementById('opt-keepalive');

    // Response Elements
    const responseStatus = document.getElementById('response-status');
    const responseTime = document.getElementById('response-time');
    const responseSize = document.getElementById('response-size');
    const responseUrl = document.getElementById('response-url');
    const responsePreview = document.querySelector('#response-preview code');
    const responseRaw = document.querySelector('#response-raw code');

    // Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    // Dynamic Lists
    const queryParamsContainer = document.getElementById('query-params-container');
    const headersContainer = document.getElementById('headers-container');
    const addParamBtn = document.getElementById('add-param-btn');
    const addHeaderBtn = document.getElementById('add-header-btn');
    const keyValueTemplate = document.getElementById('key-value-template');

    // Body Builder
    const bodyModeBtns = document.querySelectorAll('.body-mode-btn');
    const bodyPanels = document.querySelectorAll('[data-body-panel]');
    const bodyFieldsContainer = document.getElementById('body-fields-container');
    const addBodyFieldBtn = document.getElementById('add-body-field-btn');
    const bodyFieldTemplate = document.getElementById('body-field-template');
    const jsonBodyPreview = document.getElementById('json-body');
    const jsonBodyRaw = document.getElementById('json-body-raw');

    // Load saved state (Simple auto-restore)
    loadState();

    // --- Event Listeners ---

    // Tab Switching
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Check if this is a response tab or request tab
            const isResponseTab = btn.hasAttribute('data-res-tab');
            const targetAttr = isResponseTab ? 'data-res-tab' : 'data-tab';

            // Filter buttons based on context (request vs response)
            const siblingBtns = isResponseTab
                ? document.querySelectorAll('[data-res-tab]')
                : document.querySelectorAll('[data-tab]');

            siblingBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            if (!isResponseTab) {
                // Request tabs control visibility of panes
                const targetId = btn.getAttribute(targetAttr);
                tabPanes.forEach(pane => {
                    pane.classList.remove('active');
                    if (pane.id === targetId) pane.classList.add('active');
                });
            } else {
                const activeResponseView = btn.getAttribute(targetAttr);
                const isPreview = activeResponseView === 'preview';
                document.getElementById('response-preview').classList.toggle('hidden', !isPreview);
                document.getElementById('response-raw').classList.toggle('hidden', isPreview);
            }
        });
    });

    // Dynamic Key-Value Pairs
    addParamBtn.addEventListener('click', () => addKeyValuePair(queryParamsContainer));
    addHeaderBtn.addEventListener('click', () => addKeyValuePair(headersContainer));

    addBodyFieldBtn.addEventListener('click', () => {
        addBodyField();
        updateBodyPreview();
        saveState();
    });

    bodyModeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            setBodyMode(btn.getAttribute('data-body-mode'));
            saveState();
        });
    });

    queryParamsContainer.addEventListener('click', (e) => handleRemoveBtn(e));
    headersContainer.addEventListener('click', (e) => handleRemoveBtn(e));
    bodyFieldsContainer.addEventListener('click', (e) => handleBodyFieldRemove(e));
    bodyFieldsContainer.addEventListener('input', () => {
        updateBodyPreview();
        saveState();
    });
    bodyFieldsContainer.addEventListener('change', (e) => {
        if (e.target.closest('.body-field-type')) {
            syncBodyFieldValueState(e.target.closest('.body-field-row'));
            updateBodyPreview();
            saveState();
        }
    });
    jsonBodyRaw.addEventListener('input', saveState);

    // Form Submission
    requestForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await sendRequest();
    });

    // Auto-save on input changes
    urlInput.addEventListener('input', saveState);
    methodSelect.addEventListener('change', saveState);

    // Auto-save Options
    const optInputs = [optMode, optCredentials, optCache, optRedirect, optReferrer, optIntegrity, optKeepalive];
    optInputs.forEach(input => input.addEventListener('change', saveState));
    optIntegrity.addEventListener('input', saveState);


    // --- Functions ---

    function addKeyValuePair(container, key = '', value = '') {
        const clone = keyValueTemplate.content.cloneNode(true);
        const inputs = clone.querySelectorAll('.kv-input');
        inputs[0].value = key;
        inputs[1].value = value;
        container.appendChild(clone);
    }

    function addBodyField(field = {}) {
        const clone = bodyFieldTemplate.content.cloneNode(true);
        const row = clone.querySelector('.body-field-row');
        const keyInput = clone.querySelector('.body-field-key');
        const typeSelect = clone.querySelector('.body-field-type');
        const valueInput = clone.querySelector('.body-field-value');

        keyInput.value = field.key || '';
        typeSelect.value = field.type || 'string';
        valueInput.value = field.value || '';

        bodyFieldsContainer.appendChild(clone);
        syncBodyFieldValueState(row);
        return row;
    }

    function handleBodyFieldRemove(e) {
        if (e.target.closest('.remove-btn')) {
            const row = e.target.closest('.body-field-row');
            if (row) {
                row.remove();
                if (bodyFieldsContainer.children.length === 0) {
                    addBodyField();
                }
                updateBodyPreview();
                saveState();
            }
        }
    }

    function syncBodyFieldValueState(row) {
        if (!row) return;

        const typeSelect = row.querySelector('.body-field-type');
        const valueInput = row.querySelector('.body-field-value');
        const bodyType = typeSelect.value;

        valueInput.disabled = bodyType === 'null';
        valueInput.placeholder = bodyType === 'boolean'
            ? 'true or false'
            : bodyType === 'number'
                ? '123'
                : bodyType === 'json'
                    ? '{"nested": true}'
                    : 'Value';

        if (bodyType === 'null') {
            valueInput.value = '';
        }
    }

    function setBodyMode(mode) {
        const activeMode = mode === 'raw' ? 'raw' : 'builder';

        bodyModeBtns.forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-body-mode') === activeMode);
        });

        bodyPanels.forEach(panel => {
            panel.classList.toggle('active', panel.getAttribute('data-body-panel') === activeMode);
        });
    }

    function getBodyMode() {
        const activeButton = document.querySelector('.body-mode-btn.active');
        return activeButton ? activeButton.getAttribute('data-body-mode') : 'builder';
    }

    function buildBodyFromFields() {
        const rows = bodyFieldsContainer.querySelectorAll('.body-field-row');
        const body = {};
        let hasBodyFields = false;

        for (const row of rows) {
            const key = row.querySelector('.body-field-key').value.trim();
            const type = row.querySelector('.body-field-type').value;
            const rawValue = row.querySelector('.body-field-value').value.trim();

            if (!key) continue;

            hasBodyFields = true;

            if (type === 'null') {
                body[key] = null;
                continue;
            }

            if (type === 'boolean') {
                body[key] = rawValue.toLowerCase() === 'true';
                continue;
            }

            if (type === 'number') {
                const parsedNumber = Number(rawValue);
                if (Number.isNaN(parsedNumber)) {
                    return { error: `"${key}" needs a valid number.` };
                }
                body[key] = parsedNumber;
                continue;
            }

            if (type === 'json') {
                try {
                    body[key] = rawValue ? JSON.parse(rawValue) : null;
                } catch {
                    return { error: `"${key}" needs valid JSON.` };
                }
                continue;
            }

            body[key] = rawValue;
        }

        if (!hasBodyFields) {
            return { json: '' };
        }

        return { json: JSON.stringify(body, null, 2) };
    }

    function updateBodyPreview() {
        const result = buildBodyFromFields();
        if (result.error) {
            jsonBodyPreview.value = '';
            jsonBodyPreview.dataset.error = result.error;
            return result;
        }

        jsonBodyPreview.dataset.error = '';
        jsonBodyPreview.value = result.json || '';
        return result;
    }

    function getRequestBodyContent() {
        if (getBodyMode() === 'raw') {
            return jsonBodyRaw.value;
        }

        const result = updateBodyPreview();
        if (result.error) {
            return { error: result.error };
        }

        return { body: jsonBodyPreview.value };
    }

    function serializeBodyFields() {
        return Array.from(bodyFieldsContainer.querySelectorAll('.body-field-row')).map(row => ({
            key: row.querySelector('.body-field-key').value,
            type: row.querySelector('.body-field-type').value,
            value: row.querySelector('.body-field-value').value
        }));
    }

    function restoreBodyFields(fields) {
        bodyFieldsContainer.innerHTML = '';
        if (fields && fields.length) {
            fields.forEach(field => addBodyField(field));
        } else {
            addBodyField();
        }
        updateBodyPreview();
    }

    function handleRemoveBtn(e) {
        if (e.target.closest('.remove-btn')) {
            e.target.closest('.key-value-pair').remove();
        }
    }

    function getKeyValuePairs(container) {
        const pairs = {};
        const rows = container.querySelectorAll('.key-value-pair');
        rows.forEach(row => {
            const inputs = row.querySelectorAll('.kv-input');
            const key = inputs[0].value.trim();
            const value = inputs[1].value.trim();
            if (key) pairs[key] = value;
        });
        return pairs;
    }

    async function sendRequest() {
        const url = urlInput.value;
        const method = methodSelect.value;
        const queryParams = getKeyValuePairs(queryParamsContainer);
        const headers = getKeyValuePairs(headersContainer);
        const bodyContent = getRequestBodyContent();
        const bodyText = typeof bodyContent === 'string'
            ? bodyContent
            : bodyContent?.body || '';

        // Construct URL with Params
        const urlObj = new URL(url);
        Object.keys(queryParams).forEach(key => urlObj.searchParams.append(key, queryParams[key]));

        const options = {
            method,
            headers: headers,
            mode: optMode.value,
            credentials: optCredentials.value,
            cache: optCache.value,
            redirect: optRedirect.value,
            referrerPolicy: optReferrer.value || undefined, // empty string means default
            keepalive: optKeepalive.checked
        };

        if (optIntegrity.value.trim()) {
            options.integrity = optIntegrity.value.trim();
        }

        if (bodyContent && bodyContent.error) {
            alert(bodyContent.error);
            return;
        }

        if (method !== 'GET' && method !== 'HEAD' && bodyText.trim()) {
            if (bodyContent.error) {
                alert(bodyContent.error);
                return;
            }

            try {
                // Validate JSON
                JSON.parse(bodyText);
                options.body = bodyText;

                // Auto-add content-type if not present
                if (!Object.keys(headers).find(k => k.toLowerCase() === 'content-type')) {
                    options.headers['Content-Type'] = 'application/json';
                }
            } catch (err) {
                alert('Invalid JSON Body');
                return;
            }
        }

        // Reset response state before a new request so the loading message does not linger.
        emptyState.classList.remove('hidden');
        responseSection.classList.add('hidden');
        responsePreview.innerHTML = '';
        responseRaw.textContent = '';
        responseUrl.textContent = '';
        document.querySelector('[data-res-tab="preview"]').click();

        // GUI Updates
        emptyState.innerHTML = '<p>Sending...</p>';

        const startTime = performance.now();

        try {
            const response = await fetch(urlObj.toString(), options);
            const endTime = performance.now();

            const data = await response.text(); // Get text first to calculate size accurately
            const size = new TextEncoder().encode(data).length;
            const time = (endTime - startTime).toFixed(0);

            // Update UI
            emptyState.classList.add('hidden');
            responseSection.classList.remove('hidden');

            responseStatus.innerText = `${response.status} ${response.statusText}`;
            responseStatus.className = 'meta-value status-badge ' + (response.ok ? 'status-success' : 'status-error');
            responseTime.innerText = `${time}ms`;
            responseSize.innerText = formatSize(size);
            responseUrl.textContent = urlObj.toString();
            responseRaw.textContent = data;

            // Try Formatting JSON
            try {
                const json = JSON.parse(data);
                responsePreview.innerHTML = syntaxHighlight(json);
            } catch {
                responsePreview.innerText = data; // Plain text fallback
            }

        } catch (error) {
            responseSection.classList.add('hidden');
            emptyState.innerHTML = `<p style="color:red">Error: ${error.message}</p><p style="font-size:0.8rem">Check console for details (CORS?)</p>`;
            console.error(error);
        }

        saveState();
    }

    // --- Helpers ---

    function formatSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    function syntaxHighlight(json) {
        if (typeof json != 'string') {
            json = JSON.stringify(json, undefined, 2);
        }
        json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
            var cls = 'number';
            if (/^"/.test(match)) {
                if (/:$/.test(match)) {
                    cls = 'key';
                } else {
                    cls = 'string';
                }
            } else if (/true|false/.test(match)) {
                cls = 'boolean';
            } else if (/null/.test(match)) {
                cls = 'null';
            }
            return '<span class="' + cls + '">' + match + '</span>';
        });
    }

    function saveState() {
        const state = {
            url: urlInput.value,
            method: methodSelect.value,
            body: {
                mode: getBodyMode(),
                raw: jsonBodyRaw.value,
                fields: serializeBodyFields()
            },
            options: {
                mode: optMode.value,
                credentials: optCredentials.value,
                cache: optCache.value,
                redirect: optRedirect.value,
                referrerPolicy: optReferrer.value,
                integrity: optIntegrity.value,
                keepalive: optKeepalive.checked
            }
            // Could save params/headers too but might be annoying if sensitive
        };
        localStorage.setItem('api-tester-state', JSON.stringify(state));
    }

    function loadState() {
        const saved = localStorage.getItem('api-tester-state');
        if (saved) {
            const state = JSON.parse(saved);
            if (state.url) urlInput.value = state.url;
            if (state.method) methodSelect.value = state.method;
            if (state.body) {
                restoreBodyFields(state.body.fields);
                if (typeof state.body.raw === 'string') {
                    jsonBodyRaw.value = state.body.raw;
                }
                setBodyMode(state.body.mode || 'builder');
            } else {
                restoreBodyFields();
            }
            if (state.options) {
                if (state.options.mode) optMode.value = state.options.mode;
                if (state.options.credentials) optCredentials.value = state.options.credentials;
                if (state.options.cache) optCache.value = state.options.cache;
                if (state.options.redirect) optRedirect.value = state.options.redirect;
                if (state.options.referrerPolicy) optReferrer.value = state.options.referrerPolicy;
                if (state.options.integrity) optIntegrity.value = state.options.integrity;
                if (state.options.keepalive !== undefined) optKeepalive.checked = state.options.keepalive;
            }
            // Migration from old simple credentials checkbox
            if (state.credentials) optCredentials.value = 'include';
        }
        // Initialize one empty param row if empty
        if (queryParamsContainer.children.length === 0) addKeyValuePair(queryParamsContainer);
        if (headersContainer.children.length === 0) addKeyValuePair(headersContainer);
        if (bodyFieldsContainer.children.length === 0) {
            addBodyField();
            updateBodyPreview();
        }
    }
});
