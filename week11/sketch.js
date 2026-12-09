
let ridershipData = [];
let currentHour = 0;
let maxRidership = 1;
let activity = 0;
let timeSlider;
let playButton;
let autoPlay = true;
let lastHourChange = 0;
let animationTime = 0;
let dataError = "";
let audioContext;
let soundEnabled = false;
let lastNoteTime = 0;
let soundButton;

// A minor pentatonic scale
const notes = [
  110.00,
  130.81,
  146.83,
  164.81,
  196.00,
  220.00,
  261.63,
  293.66,
  329.63
];

// Abstract subway routes
const routes = [
  {
    color: "#ee4659",
    points: [
      [100, 385],
      [220, 290],
      [285, 205],
      [320, 120],
      [365, 38]
    ]
  },
  {
    color: "#3984ff",
    points: [
      [80, 330],
      [200, 285],
      [270, 200],
      [300, 100],
      [315, 25]
    ]
  },
  {
    color: "#ff963f",
    points: [
      [530, 390],
      [435, 310],
      [310, 240],
      [300, 170],
      [360, 110],
      [550, 70]
    ]
  },
  {
    color: "#efcd46",
    points: [
      [600, 210],
      [480, 170],
      [345, 187],
      [260, 260],
      [210, 395]
    ]
  },
  {
    color: "#35d398",
    points: [
      [430, 30],
      [380, 120],
      [340, 210],
      [390, 275],
      [490, 386]
    ]
  },
  {
    color: "#b77cf7",
    points: [
      [585, 110],
      [480, 130],
      [395, 155],
      [295, 170],
      [235, 215]
    ]
  }
];

async function setup() {
  let canvas = createCanvas(900, 700);

  textFont("monospace");
  // Sound control button
soundButton = createButton("Sound OFF");

soundButton.position(
  canvas.elt.offsetLeft + 790,
  canvas.elt.offsetTop + 90
);

soundButton.style("background", "#202838");
soundButton.style("color", "#ffffff");
soundButton.style("border", "1px solid #465064");
soundButton.style("padding", "8px 12px");
soundButton.style("cursor", "pointer");

soundButton.mousePressed(async () => {
  if (!audioContext) {
    audioContext = new (
      window.AudioContext ||
      window.webkitAudioContext
    )();
  }

  if (!soundEnabled) {
    await audioContext.resume();
    soundEnabled = true;
  } else {
    soundEnabled = false;
    await audioContext.suspend();
  }

  soundButton.html(
    soundEnabled ? "Sound ON" : "Sound OFF"
  );
});

  // Create the time slider
  timeSlider = createSlider(0, 23, 0, 1);
  timeSlider.position(
    canvas.elt.offsetLeft + 40,
    canvas.elt.offsetTop + 625
  );

  timeSlider.size(820);
  timeSlider.style("accent-color", "#ffffff");

  timeSlider.input(() => {
    autoPlay = false;
    currentHour = Number(timeSlider.value());
    playButton.html("Play");
  });

  // Play and pause button
  playButton = createButton("Pause");

  playButton.position(
    canvas.elt.offsetLeft + 790,
    canvas.elt.offsetTop + 565
  );

  playButton.style("background", "#202838");
  playButton.style("color", "#ffffff");
  playButton.style("border", "1px solid #465064");
  playButton.style("padding", "8px 15px");
  playButton.style("cursor", "pointer");

  playButton.mousePressed(() => {
    autoPlay = !autoPlay;
    lastHourChange = millis();
    playButton.html(autoPlay ? "Pause" : "Play");
  });

  // Load the real MTA data
  try {
    let response = await fetch("subway_data.csv");

    if (!response.ok) {
      throw new Error("CSV file not found");
    }

    let csv = await response.text();

    let rows = csv.trim().split(/\r?\n/);

    let headers = rows[0]
      .replace(/"/g, "")
      .replace(/^\uFEFF/, "")
      .split(",")
      .map(value => value.trim());

    let hourIndex = headers.indexOf("hour");
    let entriesIndex = headers.indexOf("entries");

    if (hourIndex === -1 || entriesIndex === -1) {
      throw new Error("CSV must contain hour and entries");
    }

    ridershipData = new Array(24).fill(null);

    for (let i = 1; i < rows.length; i++) {
      let columns = rows[i]
        .replace(/"/g, "")
        .split(",");

      let hour = Number(columns[hourIndex]);
      let entries = Number(columns[entriesIndex]);

      if (
        Number.isInteger(hour) &&
        hour >= 0 &&
        hour < 24 &&
        Number.isFinite(entries) &&
        entries >= 0
      ) {
        ridershipData[hour] = entries;
      }
    }

    if (ridershipData.some(value => value === null)) {
      throw new Error("CSV must contain all 24 hours");
    }

    maxRidership = Math.max(1, ...ridershipData);

    lastHourChange = millis();

    console.log("MTA data loaded:", ridershipData);

  } catch (error) {
    dataError = error.message;
    console.error(error);
  }
}

function draw() {
  background("#080c17");

  if (dataError) {
    fill(255, 100, 100);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(16);
    text(dataError, width / 2, height / 2);
    return;
  }

  if (ridershipData.length !== 24) {
    fill(255);
    textAlign(CENTER, CENTER);
    text("Loading MTA data...", width / 2, height / 2);
    return;
  }

  // Automatically advance one hour every 2 seconds
  if (autoPlay && millis() - lastHourChange > 2000) {
    currentHour = (currentHour + 1) % 24;
    timeSlider.value(currentHour);
    lastHourChange = millis();
  }

  let ridership = ridershipData[currentHour];

  let targetActivity = ridership / maxRidership;

  // Smooth transitions between hours
  activity = lerp(activity, targetActivity, 0.04);

  // Generate music based on subway ridership
updateMusic();

  // Particle movement
  animationTime += 0.001 + activity * 0.003;

  drawGrid();

  // Draw abstract subway network
  push();

  translate(20, 55);
  scale(1.32, 1.12);

  for (let i = 0; i < routes.length; i++) {
    drawRoute(routes[i], i);
  }

  pop();

  drawTitle();
  drawInterface(ridership);
}

// Background city grid
function drawGrid() {
  push();

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, width, 540);
  drawingContext.clip();

  stroke(24, 34, 52);
  strokeWeight(1);

  for (let i = -10; i < 25; i++) {
    line(
      i * 65 - 150,
      540,
      i * 65 + 150,
      0
    );
  }

  for (let i = 0; i < 15; i++) {
    line(
      0,
      i * 45,
      width,
      i * 45 + 55
    );
  }

  drawingContext.restore();

  pop();
}

// Draw each subway route
function drawRoute(route, routeIndex) {
  let routeColor = color(route.color);

  // Route brightness depends on ridership
  routeColor.setAlpha(
    45 + activity * 150
  );

  noFill();
  stroke(routeColor);
  strokeWeight(1 + activity * 2);

  beginShape();

  for (let point of route.points) {
    vertex(point[0], point[1]);
  }

  endShape();

  // Draw glowing station nodes
  for (let point of route.points) {
    let stationColor = color(route.color);

    drawingContext.shadowBlur = 8;
    drawingContext.shadowColor = route.color;

    noStroke();
    fill(stationColor);

    circle(
      point[0],
      point[1],
      5 + activity * 3
    );
  }

  // More riders = more visible particles
  let particleCount = floor(
    activity * 65
  );

  for (let i = 0; i < particleCount; i++) {
    let progress = (
      i * 0.137 +
      routeIndex * 0.21 +
      animationTime
    ) % 1;

    let position = getRoutePosition(
      route.points,
      progress
    );

    let particleColor = color(route.color);

    particleColor.setAlpha(
      120 + activity * 135
    );

    drawingContext.shadowBlur = 10;
    drawingContext.shadowColor = route.color;

    noStroke();
    fill(particleColor);

    circle(
      position.x,
      position.y,
      2 + activity * 2
    );
  }

  drawingContext.shadowBlur = 0;
}

// Calculate a particle's position along a route
function getRoutePosition(points, progress) {
  let segmentCount = points.length - 1;

  let position = progress * segmentCount;

  let index = min(
    floor(position),
    segmentCount - 1
  );

  let amount = position - index;

  return {
    x: lerp(
      points[index][0],
      points[index + 1][0],
      amount
    ),

    y: lerp(
      points[index][1],
      points[index + 1][1],
      amount
    )
  };
}

// Artwork title
function drawTitle() {
  noStroke();
  textAlign(LEFT, TOP);

  fill(245);
  textSize(25);
  textStyle(BOLD);

  text(
    "THE PULSE OF NEW YORK",
    30,
    25
  );

  textStyle(NORMAL);
  textSize(13);
  fill(150, 165, 190);

  text(
    "MTA RIDERSHIP / ABSTRACT DATA PORTRAIT",
    30,
    58
  );
}

// Time and data interface
function drawInterface(ridership) {
  noStroke();
  fill("#101522");
  rect(0, 540, width, 160);

  stroke(45, 55, 75);
  line(0, 540, width, 540);

  noStroke();
  textAlign(LEFT, TOP);

  fill(160);
  textSize(12);
  text("TIME OF DAY", 40, 555);

  fill(255);
  textSize(32);

  let hourText = String(currentHour)
    .padStart(2, "0");

  text(hourText + ":00", 40, 575);

  // Actual hourly ridership
  fill(160);
  textSize(12);
  text("HOURLY RIDERSHIP", 260, 555);

  fill(255);
  textSize(24);

  text(
    ridership.toLocaleString(),
    260,
    580
  );

  // Relative activity level
  let status;

  if (activity > 0.75) {
    status = "Peak Activity";
  } else if (activity > 0.3) {
    status = "Active";
  } else {
    status = "Quiet";
  }

  fill(160);
  textSize(12);
  text("CITY ACTIVITY", 540, 555);

  fill(255);
  textSize(20);
  text(status, 540, 580);

  // Timeline labels
  fill(150);
  textSize(12);

  textAlign(LEFT, TOP);
  text("00:00", 40, 655);

  textAlign(CENTER, TOP);
  text("06:00", 254, 655);
  text("12:00", 468, 655);
  text("18:00", 682, 655);

  textAlign(RIGHT, TOP);
  text("23:00", 860, 655);

  textAlign(CENTER, TOP);
  textSize(10);
  fill(100, 115, 140);

  text(
    "SOURCE: MTA SUBWAY HOURLY RIDERSHIP | SCHEMATIC NETWORK",
    width / 2,
    682
  );
}

function updateMusic() {
  if (!soundEnabled || !audioContext) return;
  if (audioContext.state !== "running") return;

  // Higher ridership creates a faster rhythm
  let interval = map(
    activity,
    0, 1,
    1800, 180
  );

  if (millis() - lastNoteTime > interval) {
    lastNoteTime = millis();

    // Higher activity introduces higher notes
    let noteRange = floor(
      map(activity, 0, 1, 3, notes.length)
    );

    let frequency = notes[
      floor(random(noteRange))
    ];

    // Volume responds to city activity
    let volume = map(
      activity,
      0, 1,
      0.025, 0.12
    );

    playCityNote(frequency, volume);
  }
}

function playCityNote(frequency, volume) {
  let now = audioContext.currentTime;

  let oscillator = audioContext.createOscillator();
  let harmonic = audioContext.createOscillator();
  let gain = audioContext.createGain();
  let harmonicGain = audioContext.createGain();

  // Soft electronic tone
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  // Add a subtle harmonic
  harmonic.type = "sine";
  harmonic.frequency.value = frequency * 2;
  harmonicGain.gain.value = 0.15;

  // Smooth musical envelope
  gain.gain.setValueAtTime(0.0001, now);

  gain.gain.exponentialRampToValueAtTime(
    volume,
    now + 0.08
  );

  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    now + 1.2
  );

  oscillator.connect(gain);

  harmonic.connect(harmonicGain);
  harmonicGain.connect(gain);

  gain.connect(audioContext.destination);

  oscillator.start(now);
  harmonic.start(now);

  oscillator.stop(now + 1.3);
  harmonic.stop(now + 1.3);

  harmonic.onended = () => {
    oscillator.disconnect();
    harmonic.disconnect();
    harmonicGain.disconnect();
    gain.disconnect();
  };
}


