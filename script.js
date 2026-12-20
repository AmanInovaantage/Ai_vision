// =====================================
// AI VISION ROBOT
// script.js
// =====================================

// HTML ELEMENTS
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const capturedImage = document.getElementById("capturedImage");
const startCameraBtn = document.getElementById("startCameraBtn");
const connectBtn = document.getElementById("connectBtn");
const captureBtn = document.getElementById("captureBtn");
const describeBtn = document.getElementById("describeBtn");
const description = document.getElementById("description");
const historyList = document.getElementById("historyList");
const statusText = document.getElementById("statusText");
const statusCircle = document.getElementById("statusCircle");
const loading = document.getElementById("loading");
const resultImage = document.getElementById("resultImage");
const resultTitle = document.getElementById("resultTitle");
const resultMeta = document.getElementById("resultMeta");

let imageBase64 = "";
let initialCaptureSelected = false;
let port = null;
let cameraStream = null;
let currentCameraMode = "user";
let cameraMirrored = false;
let cameraFilter = "none";

// =====================================
// CAMERA FUNCTION
// =====================================
async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("This browser does not support camera access.");
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: currentCameraMode,
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });

        cameraStream = stream;
        if (video) {
            video.srcObject = stream;
            video.muted = true;
            video.playsInline = true;
            await video.play().catch(() => {});
        }

        document.getElementById("cameraFrame")?.classList.add("cameraFrameActive");
        statusText.innerHTML = "Camera connected";
        statusCircle.style.background = "lime";
    } catch (error) {
        console.error(error);
        alert("Camera access failed. Check permission and allow webcam access.");
    }
}

// =====================================
// CAMERA CONTROLS
// =====================================
function applyVideoEffect() {
    if (!video) return;

    const activeButton = document.querySelector(".filterBtn.active");
    if (cameraFilter === "cool") {
        video.style.filter = activeButton?.dataset.cssFilter || "contrast(1.15) saturate(1.25) brightness(1.04)";
    } else if (cameraFilter === "anime") {
        video.style.filter = activeButton?.dataset.cssFilter || "contrast(1.28) saturate(1.55) brightness(1.08)";
    } else if (cameraFilter === "ninja") {
        video.style.filter = activeButton?.dataset.cssFilter || "contrast(1.32) saturate(1.5) brightness(1.07)";
    } else {
        video.style.filter = cameraFilter;
    }

    document.getElementById("cameraFrame")?.classList.toggle("cameraCool", cameraFilter === "cool");
    document.getElementById("cameraFrame")?.classList.toggle("cameraAnime", cameraFilter === "anime");
    document.getElementById("cameraFrame")?.classList.toggle("cameraNinja", cameraFilter === "ninja");

    const zoom = document.getElementById("cameraZoom")?.value || "1";
    video.style.transform = `${cameraMirrored ? "scaleX(-1)" : ""} scale(${zoom})`.trim();
}

async function switchCamera() {
    if (!navigator.mediaDevices?.enumerateDevices) {
        alert("Camera switching is not supported in this browser.");
        return;
    }

    currentCameraMode = currentCameraMode === "user" ? "environment" : "user";

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    await startCamera();
}

// =====================================
// CAPTURE IMAGE
// =====================================
function showCapturedResult(imageSrc, title = "Captured Image") {
    if (resultImage) {
        resultImage.src = imageSrc;
    }

    if (resultTitle) {
        resultTitle.textContent = title;
    }

    if (resultMeta) {
        resultMeta.textContent = "Captured image ready for AI analysis.";
    }
}

async function uploadCapture(imageData) {
    try {
        if (!imageData || !imageData.startsWith('data:image/')) {
            throw new Error('No valid captured image data');
        }

        loading.style.display = "block";
        statusText.innerHTML = "Uploading capture...";

        const res = await fetch('/captures-api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: imageData })
        });

        const json = await res.json();
        loading.style.display = "none";

        if (!json || !json.success) {
            statusText.innerHTML = "Upload failed";
            addHistory('Upload failed');
            return { success: false, error: json?.description || 'Upload failed' };
        }

        statusText.innerHTML = "Capture uploaded";
        addHistory('Capture uploaded');
        fetchGallery();
        return { success: true, capture: json.capture };
    } catch (e) {
        loading.style.display = "none";
        console.error(e);
        statusText.innerHTML = "Upload error";
        addHistory('Upload error');
        return { success: false, error: e.message || 'Upload error' };
    }
}

async function captureImage() {
    if (!video || !video.srcObject) {
        alert("Start camera first");
        return;
    }

    try {
        const ctx = canvas.getContext("2d");
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;

        ctx.save();
        ctx.filter = cameraFilter === "cool"
            ? "contrast(1.15) saturate(1.25) brightness(1.04)"
            : cameraFilter === "anime"
                ? "contrast(1.28) saturate(1.55) brightness(1.08)"
                : cameraFilter === "ninja"
                    ? "contrast(1.32) saturate(1.5) brightness(1.07)"
                    : cameraFilter;
        if (cameraMirrored) {
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (cameraFilter === "cool") {
            ctx.globalCompositeOperation = "color";
            ctx.fillStyle = "rgba(25, 145, 255, 0.34)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (cameraFilter === "anime") {
            ctx.globalCompositeOperation = "screen";
            ctx.fillStyle = "rgba(255, 190, 230, 0.12)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (cameraFilter === "ninja") {
            ctx.globalCompositeOperation = "screen";
            ctx.fillStyle = "rgba(255, 130, 20, 0.18)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.globalCompositeOperation = "color";
            ctx.fillStyle = "rgba(20, 90, 255, 0.12)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.save();
            ctx.globalCompositeOperation = "screen";
            ctx.lineCap = "round";
            for (let tail = 0; tail < 9; tail += 1) {
                const spread = (tail - 4) * canvas.height * 0.018;
                ctx.beginPath();
                ctx.moveTo(canvas.width * 0.52, canvas.height * 0.88);
                ctx.bezierCurveTo(
                    canvas.width * (0.68 + tail * 0.008),
                    canvas.height * (0.72 + spread / canvas.height),
                    canvas.width * (0.82 + tail * 0.006),
                    canvas.height * (0.55 + spread / canvas.height),
                    canvas.width * (0.92 + tail * 0.002),
                    canvas.height * (0.22 + tail * 0.018)
                );
                ctx.strokeStyle = `rgba(255, ${120 + tail * 8}, 20, 0.38)`;
                ctx.lineWidth = Math.max(3, canvas.width * 0.012);
                ctx.shadowColor = "rgba(255, 128, 24, 0.9)";
                ctx.shadowBlur = Math.max(8, canvas.width * 0.018);
                ctx.stroke();
            }
            ctx.restore();

            ctx.save();
            ctx.globalCompositeOperation = "screen";
            const orbX = canvas.width * 0.72;
            const orbY = canvas.height * 0.42;
            const orbRadius = Math.max(18, canvas.width * 0.055);
            const glow = ctx.createRadialGradient(orbX, orbY, orbRadius * 0.08, orbX, orbY, orbRadius);
            glow.addColorStop(0, "rgba(255, 255, 255, 1)");
            glow.addColorStop(.18, "rgba(115, 235, 255, 1)");
            glow.addColorStop(.48, "rgba(25, 125, 255, .92)");
            glow.addColorStop(1, "rgba(20, 70, 255, 0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(orbX, orbY, orbRadius, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "rgba(170, 245, 255, .9)";
            ctx.lineWidth = Math.max(1.5, orbRadius * .08);
            for (let ring = 0; ring < 3; ring += 1) {
                ctx.beginPath();
                ctx.ellipse(
                    orbX,
                    orbY,
                    orbRadius * (.65 + ring * .13),
                    orbRadius * (.28 + ring * .07),
                    ring * 0.9,
                    0,
                    Math.PI * 2
                );
                ctx.stroke();
            }
            ctx.restore();
        }
        ctx.restore();
        imageBase64 = canvas.toDataURL("image/jpeg");

        capturedImage.src = imageBase64;
        showCapturedResult(imageBase64, "Captured Image");
        statusText.innerHTML = "Image Captured";
        addHistory("Image captured");

        const uploadResult = await uploadCapture(imageBase64);
        const capture = uploadResult.capture;
        const hasSavedAnalysis = uploadResult.success &&
            capture?.source !== 'mock' &&
            Boolean(capture?.description || capture?.caption_long || capture?.caption_short);

        if (hasSavedAnalysis) {
            renderDetailedDescription({
                description: capture.description || capture.caption_long || capture.caption_short,
                structured: {
                    image_title: capture.caption_short || "Captured Image",
                    caption_short: capture.caption_short,
                    caption_long: capture.caption_long,
                    tags: capture.tags,
                    objects: capture.objects
                }
            });
            statusText.innerHTML = "Image description ready";
        } else {
            statusText.textContent = uploadResult.error || 'Capture failed';
            description.textContent = statusText.textContent;
        }
    } catch (error) {
        console.error('Capture failed', error);
        statusText.innerHTML = "Upload error";
    }
}

// Gallery + Search
const galleryGrid = document.getElementById('galleryGrid');
const searchInput = document.getElementById('searchInput');

async function fetchGallery() {
    try {
        const res = await fetch('/captures-api');
        const json = await res.json();
        if (!json.success) return;
        renderGallery(json.captures);

        if (!initialCaptureSelected) {
            initialCaptureSelected = true;
            let openedCapture = false;
            for (const capture of json.captures || []) {
                if (await openDetail(capture.id)) {
                    openedCapture = true;
                    break;
                }
            }
            if (!openedCapture && json.captures?.length) {
                description.textContent = 'No readable saved image found. Capture a new image to analyze.';
            }
        }
    } catch (e) {
        console.error('Failed to fetch gallery', e);
    }
}

function renderGallery(items) {
    if (!galleryGrid) return;
    galleryGrid.innerHTML = '';
    if (!items || items.length === 0) {
        galleryGrid.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:#ddd;">No captures yet</div>';
        return;
    }

    items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'galleryCard';
        div.style.cursor = 'pointer';
        div.style.border = '1px solid rgba(255,255,255,.08)';
        div.style.borderRadius = '12px';
        div.style.overflow = 'hidden';
        div.style.background = 'rgba(255,255,255,.02)';

        const imageEl = document.createElement('img');
        const imageUrl = item.image_path ? item.image_path.replace(/^\//, '/') : '/' + item.image_path;
        imageEl.src = imageUrl;
        imageEl.style.width = '100%';
        imageEl.style.height = '160px';
        imageEl.style.objectFit = 'cover';
        imageEl.style.display = 'block';
        imageEl.alt = item.name || 'Capture image';

        const infoBox = document.createElement('div');
        infoBox.style.padding = '10px';
        infoBox.style.display = 'flex';
        infoBox.style.flexDirection = 'column';
        infoBox.style.gap = '8px';

        const timeText = document.createElement('div');
        timeText.textContent = new Date(item.timestamp).toLocaleString();
        timeText.style.color = '#cfcfcf';
        timeText.style.fontSize = '12px';

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.value = item.name || item.caption_short || 'Untitled capture';
        nameInput.placeholder = 'Image name';
        nameInput.style.width = '100%';
        nameInput.style.boxSizing = 'border-box';
        nameInput.style.padding = '8px 10px';
        nameInput.style.borderRadius = '8px';
        nameInput.style.border = '1px solid rgba(255,255,255,.12)';
        nameInput.style.background = '#0f172a';
        nameInput.style.color = '#fff';

        const actions = document.createElement('div');
        actions.style.display = 'flex';
        actions.style.gap = '8px';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.textContent = 'Save';
        saveBtn.style.flex = '1';
        saveBtn.style.padding = '8px 10px';
        saveBtn.style.border = 'none';
        saveBtn.style.borderRadius = '8px';
        saveBtn.style.background = '#4f46e5';
        saveBtn.style.color = '#fff';
        saveBtn.style.cursor = 'pointer';
        saveBtn.onclick = async (event) => {
            event.stopPropagation();
            const newName = nameInput.value.trim();
            if (!newName) {
                alert('Please enter a name before saving.');
                return;
            }
            const result = await saveCaptureName(item.id, newName);
            if (result.success) {
                item.name = newName;
                nameInput.value = newName;
                statusText.innerHTML = 'Image name saved';
            }
        };

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.textContent = 'Delete';
        deleteBtn.style.flex = '1';
        deleteBtn.style.padding = '8px 10px';
        deleteBtn.style.border = 'none';
        deleteBtn.style.borderRadius = '8px';
        deleteBtn.style.background = '#ef4444';
        deleteBtn.style.color = '#fff';
        deleteBtn.style.cursor = 'pointer';
        deleteBtn.onclick = async (event) => {
            event.stopPropagation();
            const ok = confirm('Delete this saved image?');
            if (!ok) return;
            const result = await deleteCapture(item.id);
            if (result.success) {
                fetchGallery();
            }
        };

        actions.appendChild(saveBtn);
        actions.appendChild(deleteBtn);
        infoBox.appendChild(timeText);
        infoBox.appendChild(nameInput);
        infoBox.appendChild(actions);

        div.appendChild(imageEl);
        div.appendChild(infoBox);
        div.onclick = (event) => {
            if (event.target === nameInput || event.target === saveBtn || event.target === deleteBtn) return;
            openDetail(item.id);
        };

        galleryGrid.appendChild(div);
    });
}

async function openDetail(id) {
    try {
        const res = await fetch(`/captures-api/${id}`);
        const json = await res.json();
        if (!json.success) return;
        const cap = json.capture;
        const imageUrl = '/' + cap.image_path.replace(/^\//, '');
        const imageResponse = await fetch(imageUrl);
        if (!imageResponse.ok) throw new Error('Could not load saved capture');
        const imageBlob = await imageResponse.blob();
        const decodedImage = await createImageBitmap(imageBlob);
        decodedImage.close();
        imageBase64 = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(imageBlob);
        });

        capturedImage.src = imageBase64;
        showCapturedResult(imageBase64, cap.caption_short || 'Captured Image');
        const savedDescription = cap.caption_long || cap.caption_short || cap.description;
        if (savedDescription) {
            description.textContent = savedDescription;
        } else {
            await describeImage(imageBase64);
        }
        if (resultMeta) {
            resultMeta.innerHTML = `<strong>Saved capture:</strong> ${new Date(cap.timestamp).toLocaleString()}`;
        }
        return true;
    } catch (e) {
        console.error(e);
        return false;
    }
}

function debounce(fn, wait = 300) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
}

async function saveCaptureName(id, name) {
    try {
        const res = await fetch(`/captures-api/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
        });

        const json = await res.json();
        if (!json || !json.success) {
            return { success: false, error: json?.description || 'Unable to save name' };
        }

        return { success: true, name: json.name };
    } catch (e) {
        console.error(e);
        return { success: false, error: 'Unable to save name' };
    }
}

async function deleteCapture(id) {
    try {
        const res = await fetch(`/captures-api/${id}`, {
            method: 'DELETE'
        });
        const json = await res.json();
        if (!json || !json.success) {
            return { success: false, error: json?.description || 'Delete failed' };
        }

        statusText.innerHTML = 'Capture deleted';
        return { success: true };
    } catch (e) {
        console.error(e);
        return { success: false, error: 'Delete failed' };
    }
}

async function deleteAllCaptures() {
    const ok = confirm('Delete all saved images? This cannot be undone.');
    if (!ok) return;

    try {
        const res = await fetch('/captures-api/all', {
            method: 'DELETE'
        });
        const json = await res.json();
        if (!json || !json.success) {
            alert(json?.description || 'Unable to delete all images');
            return;
        }
        fetchGallery();
        statusText.innerHTML = 'All images deleted';
    } catch (e) {
        console.error(e);
        alert('Unable to delete all images');
    }
}

if (searchInput) {
    searchInput.addEventListener('input', debounce(async (e) => {
        const q = e.target.value.trim();
        if (!q) { fetchGallery(); return; }
        try {
            const res = await fetch(`/captures-api/search?q=${encodeURIComponent(q)}`);
            const json = await res.json();
            if (!json.success) return;
            const results = await Promise.all(json.results.map(r => fetch(`/captures-api/${r.id}`).then(r => r.json()).then(j => j.capture)));
            renderGallery(results);
        } catch (e) {
            console.error(e);
        }
    }, 400));
}

const deleteAllCapturesBtn = document.getElementById('deleteAllCapturesBtn');
if (deleteAllCapturesBtn) {
    deleteAllCapturesBtn.onclick = deleteAllCaptures;
}

// initial gallery load
fetchGallery();

// =====================================
// AI DESCRIPTION
// =====================================
async function renderDetailedDescription(result) {
    const structured = result?.structured || {};
    const escapeHtml = (value) => String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');

    const rawTitle = structured.image_title || '';
    const rawCaption = structured.caption_short || result?.description || structured.caption_long || 'No caption available.';
    const title = escapeHtml(rawTitle || 'AI Analysis');
    const caption = escapeHtml(rawCaption);
    const normalizeText = (value) => String(value).trim().toLowerCase().replace(/[.!?]+$/, '');
    const hasDistinctTitle = rawTitle && normalizeText(rawTitle) !== normalizeText(rawCaption);
    const confidence = Number(structured.confidence);
    const confidencePercent = Number.isFinite(confidence) && confidence >= 0 && confidence <= 1
        ? Math.round(confidence * 100)
        : null;
    const dimensions = structured.dimensions;
    const dimensionsLabel = dimensions && Number(dimensions.width) > 0 && Number(dimensions.height) > 0
        ? `${Math.round(Number(dimensions.width))} × ${Math.round(Number(dimensions.height))} px`
        : '';

    const toItems = (values) => (Array.isArray(values) ? values : [])
        .map(value => {
            if (typeof value === 'string') {
                return { label: value, count: null };
            }
            if (!value || typeof value !== 'object') {
                return null;
            }
            const label = value.type || value.name || value.label;
            if (!label) {
                return null;
            }
            const count = Number(value.count);
            return { label, count: Number.isFinite(count) && count > 1 ? count : null };
        })
        .filter(Boolean);

    const keywords = [...new Set([
        ...toItems(structured.tags).map(item => item.label),
        ...toItems(structured.objects).map(item => item.label)
    ])];
    const groups = [
        { label: 'Keywords', items: toItems(keywords) },
        { label: 'Actions', items: toItems(structured.actions) },
        { label: 'Scene cues', items: toItems(structured.location_clues) },
        { label: 'Colors', items: toItems(structured.colors) },
        { label: 'Visible text', items: toItems(structured.text_detected) }
    ].filter(group => group.items.length);
    const detailsHtml = groups.map(group => `
        <section class="analysisSection">
            <h4>${group.label}</h4>
            <div class="analysisChips">${group.items.map(item => `
                <span class="analysisChip">${escapeHtml(item.label)}${item.count ? `<small>${item.count}×</small>` : ''}</span>
            `).join('')}</div>
        </section>`).join('');

    description.innerHTML = `
        <article class="analysisResult">
            <div class="analysisAvatar" aria-hidden="true">AI</div>
            <div class="analysisContent">
                <header class="analysisHeader">
                    <div class="analysisIdentity">
                        <span class="analysisEyebrow"><span class="analysisStatusDot" aria-hidden="true"></span>AI assistant</span>
                        ${hasDistinctTitle ? `<h3>${title}</h3>` : ''}
                    </div>
                    ${confidencePercent !== null ? `
                        <div class="analysisConfidence" aria-label="${confidencePercent}% confidence">
                            <div class="analysisConfidenceLabel"><span>Confidence</span><strong>${confidencePercent}%</strong></div>
                            <div class="analysisConfidenceTrack" aria-hidden="true"><span style="width:${confidencePercent}%"></span></div>
                        </div>` : ''}
                </header>
                <p class="analysisShort">${caption}</p>
                ${groups.length ? `<div class="analysisDetails">${detailsHtml}</div>` : ''}
                ${dimensionsLabel ? `<footer class="analysisFooter">Image size <strong>${dimensionsLabel}</strong></footer>` : ''}
            </div>
        </article>`;

    if (structured.image_title) {
        showCapturedResult(imageBase64, structured.image_title);
    }

    if (resultMeta) {
        resultMeta.textContent = caption;
    }
}

async function ensureAiAvailable() {
    for (let attempt = 0; attempt < 30; attempt += 1) {
        try {
            const response = await fetch('/health', {
                method: 'GET',
                cache: 'no-store'
            });

            if (response.ok) {
                const health = await response.json();
                if (health.aiAvailable === true) {
                    return true;
                }
            }
        } catch (error) {
            console.warn("Could not check AI server health:", error);
        }

        if (attempt < 29) {
            statusText.innerHTML = "Waiting for AI server...";
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }

    return false;
}

async function describeImage(imageData = imageBase64) {
    if (!imageData || imageData === "") {
        alert("Capture image first");
        return;
    }

    const aiReady = await ensureAiAvailable();
    if (!aiReady) {
        description.textContent = "AI server is unavailable. Wait for it to finish starting, or check the npm start output.";
        statusText.innerHTML = "AI server offline";
        return;
    }

    loading.style.display = "block";
    description.innerHTML = `
        <div class="analysisLoading" role="status">
            <span class="analysisPulse"></span>
            <div>
                <strong>Analyzing image</strong>
                <p>Reading visible objects, context, and visual details...</p>
            </div>
        </div>`;
    describeBtn.disabled = true;
    describeBtn.textContent = "Analyzing...";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);

    try {
        const response = await fetch("/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                image: imageData
            }),
            signal: controller.signal
        });

        const result = await response.json();
        if (!response.ok) {
            loading.style.display = "none";
            description.textContent = result.description || "Image analysis failed.";
            statusText.textContent = "Analysis failed";
            return;
        }
        clearTimeout(timeout);
        if (!result || !result.description) {
            throw new Error("AI server returned no description");
        }

        loading.style.display = "none";
        renderDetailedDescription(result);
        statusText.textContent = "Image description ready";
        speak(result.description || 'Image analyzed successfully.');
        addHistory("AI description generated");
    } catch (error) {
        clearTimeout(timeout);
        console.log(error);
        const timedOut = error.name === "AbortError";
        description.innerHTML = timedOut
            ? '<div class="analysisError"><strong>Analysis took too long</strong><p>The AI did not finish within 45 seconds. Retry with a clearer or smaller image.</p></div>'
            : '<div class="analysisError"><strong>Analysis unavailable</strong><p>Cannot connect to the AI server. Start the service and try again.</p></div>';
        loading.style.display = "none";
        statusText.innerHTML = timedOut ? "AI analysis timed out" : "AI server unavailable";
    } finally {
        clearTimeout(timeout);
        describeBtn.disabled = false;
        describeBtn.textContent = "🤖 Describe Image";
    }
}

// =====================================
// SPEECH
// =====================================
function speak(text) {
    if (!('speechSynthesis' in window)) {
        return;
    }

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find((voice) => {
        const normalized = `${voice.name} ${voice.lang}`.toLowerCase();
        return normalized.includes('female') || normalized.includes('zira') || normalized.includes('samantha') || normalized.includes('aria') || normalized.includes('google uk english female');
    }) || voices.find((voice) => voice.lang.toLowerCase().startsWith('en')) || voices[0];

    let speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = 1;
    speech.pitch = 1.2;
    speech.volume = 1;

    if (preferredVoice) {
        speech.voice = preferredVoice;
    }

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
}

if (window.speechSynthesis && typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
    window.speechSynthesis.onvoiceschanged = () => {
        // allow voice list to load before speaking
    };
}

// =====================================
// HISTORY
// =====================================
function addHistory(text) {
    if (historyList.children.length === 1 && historyList.children[0].innerText === "No detection yet.") {
        historyList.innerHTML = "";
    }

    const li = document.createElement("li");
    li.textContent = new Date().toLocaleTimeString() + " - " + text;
    historyList.prepend(li);
}

// =====================================
// ARDUINO CONNECTION
// =====================================
async function connectArduino() {
    if (!("serial" in navigator)) {
        alert("Use Chrome or Edge browser");
        return;
    }

    try {
        port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        statusText.innerHTML = "Arduino Connected";
        readArduino();
    } catch (error) {
        console.log(error);
    }
}

// =====================================
// READ ARDUINO
// =====================================
async function readArduino() {
    let decoder = new TextDecoderStream();
    port.readable.pipeTo(decoder.writable);

    let reader = decoder.readable.getReader();

    while (true) {
        let { value } = await reader.read();

        if (value) {
            console.log("Arduino:", value);

            if (value.includes("CAPTURE")) {
                statusText.innerHTML = "Object detected <15cm";
                captureImage();
            }
        }
    }
}

// =====================================
// BUTTON EVENTS
// =====================================
startCameraBtn.onclick = startCamera;
captureBtn.onclick = captureImage;
describeBtn.onclick = () => describeImage();
connectBtn.onclick = connectArduino;

document.getElementById("mirrorBtn")?.addEventListener("click", (event) => {
    cameraMirrored = !cameraMirrored;
    event.currentTarget.setAttribute("aria-pressed", String(cameraMirrored));
    document.getElementById("cameraFrame")?.classList.toggle("cameraMirror", cameraMirrored);
    applyVideoEffect();
});

document.getElementById("switchCameraBtn")?.addEventListener("click", switchCamera);

document.querySelectorAll(".filterBtn").forEach((button) => {
    button.addEventListener("click", () => {
        cameraFilter = button.dataset.filter || "none";
        document.querySelectorAll(".filterBtn").forEach(item => item.classList.remove("active"));
        button.classList.add("active");
        applyVideoEffect();
    });
});

document.getElementById("cameraZoom")?.addEventListener("input", async (event) => {
    const zoom = Number(event.target.value);
    applyVideoEffect();

    const track = cameraStream?.getVideoTracks()?.[0];
    if (track?.getCapabilities?.().zoom) {
        try {
            await track.applyConstraints({ advanced: [{ zoom }] });
        } catch (error) {
            console.warn("Hardware zoom unavailable:", error);
        }
    }
});

statusCircle.style.background = "red";
statusText.innerHTML = "Ready: start the camera";
