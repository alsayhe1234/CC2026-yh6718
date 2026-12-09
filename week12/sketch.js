
/* =========================================
   THE BODY IS A BRUSH
   Painting Through Movement

   Teachable Machine + p5.js

   Code developed with assistance from ChatGPT.
   ========================================= */

// My trained Teachable Machine pose model.
const MODEL_URL =
    "https://teachablemachine.withgoogle.com/models/rgqNMMzhY/";

let model;
let webcam;
let cameraRunning = false;

let currentPose = "Idle";
let candidatePose = "Idle";
let candidateSince = 0;

let particles = [];
let artwork;

// Minimum confidence required to accept a pose.
const CONFIDENCE_THRESHOLD = 0.80;

// The pose must remain stable before changing modes.
const HOLD_TIME = 350;

// Erasing requires a longer hold to avoid accidents.
const ERASE_HOLD_TIME = 1200;

const MAX_PARTICLES = 1600;

const poseColors = {
    Idle: "#aaaaaa",
    Rise: "#65bfff",
    Spread: "#ff9a6c",
    Gather: "#c99aff",
    Erase: "#eeeeee"
};


/* =========================================
   P5.JS SETUP
   ========================================= */

function setup() {

    let canvas = createCanvas(1000, 700);

    canvas.parent("canvas-container");

    pixelDensity(1);

    // A separate graphics layer stores the painting.
    artwork = createGraphics(width, height);

    artwork.pixelDensity(1);

    artwork.colorMode(HSB, 360, 100, 100, 100);

    artwork.background(0);

    colorMode(HSB, 360, 100, 100, 100);

    background(0);

    document.getElementById("startButton")
        .addEventListener("click", startCamera);

    document.getElementById("clearButton")
        .addEventListener("click", clearArtwork);

    document.getElementById("saveButton")
        .addEventListener("click", saveArtwork);
}


/* =========================================
   MAIN DRAW LOOP
   ========================================= */

function draw() {

    // Each classified pose controls a painting mode.
    if (currentPose === "Rise") {

        createRiseParticles();

        updateParticles();

    } else if (currentPose === "Spread") {

        createSpreadParticles();

        updateParticles();

    } else if (currentPose === "Gather") {

        createGatherParticles();

        updateParticles();

    } else if (currentPose === "Erase") {

        eraseArtwork();
    }

    // Idle preserves the painting without adding strokes.

    background(0);

    image(artwork, 0, 0);

    if (!cameraRunning) {

        drawWelcomeMessage();
    }
}


/* =========================================
   LOAD THE MACHINE LEARNING MODEL
   ========================================= */

async function startCamera() {

    const startButton =
        document.getElementById("startButton");

    startButton.disabled = true;

    setStatus("Loading model...");

    try {

        const modelURL = MODEL_URL + "model.json";

        const metadataURL = MODEL_URL + "metadata.json";

        model = await tmPose.load(
            modelURL,
            metadataURL
        );

        // Create a mirrored webcam preview.
        webcam = new tmPose.Webcam(240, 240, true);

        await webcam.setup();

        await webcam.play();

        document.getElementById("webcam-container")
            .appendChild(webcam.canvas);

        createPredictionBars();

        cameraRunning = true;

        setStatus("Camera active");

        startButton.textContent = "Camera Active";

        window.requestAnimationFrame(predictLoop);

    } catch (error) {

        console.error(error);

        setStatus("Unable to start camera or load model");

        startButton.disabled = false;

        if (webcam) {

            webcam.stop();
        }
    }
}


/* =========================================
   POSE CLASSIFICATION
   ========================================= */

async function predictLoop() {

    if (!cameraRunning) return;

    try {

        webcam.update();

        const { pose, posenetOutput } =
            await model.estimatePose(webcam.canvas);

        const predictions =
            await model.predict(posenetOutput);

        updatePredictionBars(predictions);

        let bestPrediction = predictions.reduce(
            (best, current) =>
                current.probability > best.probability
                    ? current
                    : best
        );

        // Check whether the upper body is visible.
        let bodyVisible = false;

        if (pose && pose.keypoints) {

            const requiredPoints = [
                "leftShoulder",
                "rightShoulder",
                "leftElbow",
                "rightElbow",
                "leftWrist",
                "rightWrist"
            ];

            bodyVisible = requiredPoints.every(part => {

                const point = pose.keypoints.find(
                    keypoint => keypoint.part === part
                );

                return point && point.score > 0.25;
            });
        }

        if (bodyVisible) {

            updatePose(
                bestPrediction.className,
                bestPrediction.probability
            );

        } else {

            currentPose = "Idle";

            candidatePose = "Idle";

            candidateSince = performance.now();

            updatePoseDisplay(0);
        }

    } catch (error) {

        console.error(error);

        currentPose = "Idle";

        candidatePose = "Idle";

        candidateSince = performance.now();

        setStatus("Pose detection interrupted");

        cameraRunning = false;

        if (webcam) webcam.stop();

        document.getElementById("webcam-container")
            .replaceChildren();

        const button =
            document.getElementById("startButton");

        button.disabled = false;

        button.textContent = "Restart Camera";

        return;
    }

    window.requestAnimationFrame(predictLoop);
}


/* =========================================
   STABILIZE THE RECOGNITION RESULTS
   ========================================= */

function updatePose(label, probability) {

    let recognizedPose = normalizeLabel(label);

    let now = performance.now();

    // Low-confidence predictions pause the painting.
    if (probability < CONFIDENCE_THRESHOLD) {

        currentPose = "Idle";

        candidatePose = "Idle";

        candidateSince = now;

        updatePoseDisplay(probability);

        return;
    }

    // Start measuring how long a new pose is held.
    if (recognizedPose !== candidatePose) {

        candidatePose = recognizedPose;

        candidateSince = now;

        currentPose = "Idle";
    }

    let requiredTime =
        candidatePose === "Erase"
            ? ERASE_HOLD_TIME
            : HOLD_TIME;

    if (now - candidateSince >= requiredTime) {

        currentPose = candidatePose;
    }

    updatePoseDisplay(probability);
}


// Match the labels from Teachable Machine.
function normalizeLabel(label) {

    let name = label.trim().toLowerCase();

    const names = {

        idle: "Idle",

        rise: "Rise",

        summon: "Rise",

        spread: "Spread",

        gather: "Gather",

        pray: "Gather",

        erase: "Erase",

        "hands on hip": "Erase",

        "hands on hips": "Erase"
    };

    return names[name] || "Idle";
}


/* =========================================
   PARTICLE CLASS
   ========================================= */

class Particle {

    constructor(x, y, vx, vy, hueValue, mode) {

        this.x = x;
        this.y = y;

        this.vx = vx;
        this.vy = vy;

        this.hue = hueValue;

        this.mode = mode;

        this.life = random(80, 180);

        this.maxLife = this.life;

        this.thickness = random(0.5, 2.2);

        this.noiseOffset = random(1000);
    }

    update() {

        let previousX = this.x;

        let previousY = this.y;

        // Perlin noise creates organic brush movements.
        let angle = noise(
            this.x * 0.004,
            this.y * 0.004,
            frameCount * 0.003 + this.noiseOffset
        ) * TWO_PI * 2;

        if (this.mode === "Gather") {

            // Pull particles toward the center.
            let dx = width / 2 - this.x;

            let dy = height / 2 - this.y;

            // Add rotational motion to create a vortex.
            this.vx = dx * 0.012 - dy * 0.018;

            this.vy = dy * 0.012 + dx * 0.018;

        } else {

            this.vx += cos(angle) * 0.12;

            this.vy += sin(angle) * 0.12;
        }

        this.x += this.vx;

        this.y += this.vy;

        this.life--;

        let alpha = map(
            this.life,
            0,
            this.maxLife,
            0,
            42
        );

        artwork.blendMode(ADD);

        artwork.stroke(
            this.hue,
            75,
            95,
            constrain(alpha, 0, 42)
        );

        artwork.strokeWeight(this.thickness);

        artwork.line(
            previousX,
            previousY,
            this.x,
            this.y
        );

        artwork.blendMode(BLEND);
    }

    isDead() {

        return (

            this.life <= 0 ||

            this.x < -100 ||

            this.x > width + 100 ||

            this.y < -100 ||

            this.y > height + 100
        );
    }
}


/* =========================================
   RISE — UPWARD BRUSHSTROKES
   ========================================= */

function createRiseParticles() {

    for (let i = 0; i < 7; i++) {

        let x = width / 2
            + sin(frameCount * 0.025) * width * 0.28
            + random(-60, 60);

        let y = height * 0.9;

        let hueValue =
            (frameCount * 0.7 + random(60)) % 360;

        particles.push(

            new Particle(
                x,
                y,
                random(-1.2, 1.2),
                random(-4, -1.5),
                hueValue,
                "Rise"
            )
        );
    }
}


/* =========================================
   SPREAD — OUTWARD BRUSHSTROKES
   ========================================= */

function createSpreadParticles() {

    for (let i = 0; i < 9; i++) {

        let x = width / 2;

        let y = height / 2
            + sin(frameCount * 0.035) * 120
            + random(-30, 30);

        let direction = random() > 0.5 ? 1 : -1;

        let hueValue =
            (frameCount * 0.8 + 100 + random(80)) % 360;

        particles.push(

            new Particle(
                x,
                y,
                direction * random(2, 5),
                random(-1.8, 1.8),
                hueValue,
                "Spread"
            )
        );
    }
}


/* =========================================
   GATHER — SPIRAL BRUSHSTROKES
   ========================================= */

function createGatherParticles() {

    for (let i = 0; i < 8; i++) {

        let angle = random(TWO_PI);

        let radius = random(180, 350);

        let x = width / 2 + cos(angle) * radius;

        let y = height / 2 + sin(angle) * radius;

        let hueValue =
            (frameCount * 0.6 + 220 + random(80)) % 360;

        particles.push(

            new Particle(
                x,
                y,
                0,
                0,
                hueValue,
                "Gather"
            )
        );
    }
}


/* =========================================
   UPDATE THE PARTICLE SYSTEM
   ========================================= */

function updateParticles() {

    // Limit particle count to maintain performance.
    if (particles.length > MAX_PARTICLES) {

        particles.splice(
            0,
            particles.length - MAX_PARTICLES
        );
    }

    for (let i = particles.length - 1; i >= 0; i--) {

        particles[i].update();

        if (particles[i].isDead()) {

            particles.splice(i, 1);
        }
    }
}


/* =========================================
   ERASE — FADE THE PAINTING
   ========================================= */

function eraseArtwork() {

    particles = [];

    artwork.blendMode(BLEND);

    artwork.noStroke();

    artwork.fill(0, 0, 0, 5);

    artwork.rect(0, 0, width, height);
}


/* =========================================
   CLEAR AND SAVE ARTWORK
   ========================================= */

function clearArtwork() {

    particles = [];

    artwork.background(0);
}


function saveArtwork() {

    saveCanvas(
        artwork.canvas,
        "the-body-is-a-brush",
        "png"
    );
}


/* =========================================
   USER INTERFACE
   ========================================= */

function setStatus(message) {

    document.getElementById("status")
        .textContent = message;
}


function updatePoseDisplay(probability) {

    let display = document.getElementById("currentPose");

    display.textContent = currentPose;

    display.style.color =
        poseColors[currentPose] || "#ffffff";

    document.getElementById("confidence")
        .textContent =
        "Top prediction: "
        + Math.round(probability * 100)
        + "%";
}


function createPredictionBars() {

    let container =
        document.getElementById("label-container");

    container.innerHTML = "";

    let labels = model.getClassLabels();

    labels.forEach((label, index) => {

        let row = document.createElement("div");

        row.className = "label-row";

        row.innerHTML = `
            <div class="label-text">
                <span id="name-${index}"></span>
                <span id="percent-${index}">0%</span>
            </div>

            <div class="bar-track">
                <div class="bar-fill"
                     id="bar-${index}">
                </div>
            </div>
        `;

        container.appendChild(row);

        document.getElementById("name-" + index)
            .textContent = label;
    });
}


function updatePredictionBars(predictions) {

    predictions.forEach((prediction, index) => {

        let percentage = Math.round(
            prediction.probability * 100
        );

        document.getElementById("bar-" + index)
            .style.width = percentage + "%";

        document.getElementById("percent-" + index)
            .textContent = percentage + "%";
    });
}


/* =========================================
   WELCOME SCREEN
   ========================================= */

function drawWelcomeMessage() {

    push();

    textAlign(CENTER, CENTER);

    noStroke();

    fill(0, 0, 85);

    textSize(28);

    text(
        "Your body is the brush.",
        width / 2,
        height / 2 - 20
    );

    fill(0, 0, 45);

    textSize(14);

    text(
        "Start your camera to begin painting.",
        width / 2,
        height / 2 + 22
    );

    pop();
}
