// Original illustrations created for Firefly Symphony.
let forestOriginal;
let forestRestored;

// Controls the gradual restoration of the forest.
let restorationAmount = 0;

// Controls the visibility of the webcam overlay.
let cameraOpacity = 10;

// Firefly Symphony — extends Week 9 Firefly Catcher.
// Developed with ChatGPT assistance: timing, audio scheduling and visual feedback.
// Original techniques retained: mirrored webcam, index fingertip, pentatonic sine notes.
const W=960,H=720,BPM=90,BEAT=60/BPM,LEAD=1.65,RADIUS=27,WINDOW=.24;
// Settings for advanced rhythm notes.
const HOLD_DURATION = 1.2;
const SLIDER_DURATION = 1.5;

// Initial hit detection.
const HOLD_RADIUS = 38;
const SLIDER_RADIUS = 45;

// Larger detection areas after activation.
const HOLD_ACTIVE_RADIUS = 85;
const SLIDER_ACTIVE_RADIUS = 95;

// Allow temporary tracking interruptions.
const TRACKING_TOLERANCE = 0.5;
// Forgiving detection for double notes.
const DOUBLE_RADIUS = 60;
const DOUBLE_WINDOW = 0.4;
const DOUBLE_SYNC_TOLERANCE = 0.35;
const musicalNotes=[261.63,293.66,329.63,392,440,523.25,587.33,659.25,783.99];
let video,handPose,hands=[],lastHand=0,mode='',loading=false,audioContext,master,origin=0;
let state='ready',targets=[],energy=0,hits=0,perfect=0,misses=0,nextBeat=0,feedback='',feedbackUntil=0;
let trail=[],sparks=[],stars=[],trees=[],cursor=null,runNodes=[];
const totalBeats = 84;
const originalDuration = (totalBeats + 4) * BEAT;

// The game duration changes depending on the selected music.
let duration = originalDuration;

// Store the uploaded music playback source.
let musicSource = null;
// Store the music uploaded by the player.
let uploadedAudio = null;

// Store the name of the uploaded audio file.
let uploadedFileName = '';

// Store the decoded audio samples.
let audioSamples = null;

// Store the number of audio samples per second.
let sampleRate = 0;
// Store detected musical onset times.
let beatTimes = [];

// Store the energy of each audio frame.
let audioEnergy = [];
// Store all active fingertip positions.
let cursors = [];

// Load the original forest illustrations.
async function setup() {

    createCanvas(W, H).parent('stage');
    pixelDensity(1);
    textFont('Caveat');

    forestOriginal = await loadImage('assets/forest-original.png');
    forestRestored = await loadImage('assets/forest-restored.png');
  for(let i=0;i<95;i++)stars.push({x:random(W),y:random(H),p:random(TWO_PI),r:random(1,3)});
  for(let i=0;i<15;i++)trees.push({x:random(W),w:random(12,55),bend:random(-45,45)});
  document.querySelector('#camera').onclick=enableCamera;
  document.querySelector('#mouse').onclick=()=>{if(state==='playing'||loading)return;mode='mouse';setStatus('Mouse ready.');document.querySelector('#start').disabled=false;};
  document.querySelector('#start').onclick=startGame;
  // Connect the pause button to the game state.
document.querySelector('#pause').onclick = togglePause;
// Allow players to adjust webcam opacity in real time.
document.querySelector('#cameraOpacity').addEventListener('input', (event) => {

    cameraOpacity = Number(event.target.value);

    document.querySelector('#opacityValue').textContent =
        cameraOpacity + '%';

});
// Read a new audio file when the player selects one.
document.querySelector('#audioUpload').onchange = loadAudioFile;
// Automatically prepare the default soundtrack.
await loadDefaultAudio();
}
function setStatus(s){document.querySelector('#status').textContent=s;}
async function enableCamera(){
  if(loading||state==='playing')return;
  if(handPose&&video){mode='hand';setStatus('Hand tracking ready.');document.querySelector('#start').disabled=false;return;}
  loading=true;setStatus('Loading camera and HandPose…');
  document.querySelector('#start').disabled=true;
  try{
    // Request a 4:3 feed and wait until actual video dimensions are available.
    video=await new Promise((resolve,reject)=>{
      let capture=createCapture({video:{width:640,height:480},audio:false},()=>resolve(capture));
      capture.size(640,480);capture.hide();
      setTimeout(()=>reject(new Error('Camera permission or initialization timed out')),20000);
    });
    // Allow the model to detect up to two hands.
handPose = await ml5.handPose({
    maxHands: 2
});
    handPose.detectStart(video,gotHands);mode='hand';setStatus('Hand tracking ready.');document.querySelector('#start').disabled=false;
  }catch(e){console.error(e);setStatus('Camera unavailable. Try mouse mode or reload.');if(video){video.remove();video=null;}handPose=null;}
  finally{loading=false;}
}

// Load the default soundtrack from the assets folder.
async function loadDefaultAudio() {

    try {

        const response = await fetch('assets/Nz-seven - 【New wave x Gunna TYPE BEAT x Chinese】 default-song.mp3');

        if (!response.ok) {
            throw new Error('Default soundtrack not found.');
        }

        const blob = await response.blob();

        const file = new File(
            [blob],
            'Nz-seven - 夜泊秦淮.mp3',
            { type: 'audio/mpeg' }
        );

        // Reuse the existing audio loading and analysis system.
        await loadAudioFile({
            target: {
                files: [file]
            }
        });

    } catch (error) {

        console.error(error);
        setStatus('Default music unavailable. Please upload a song.');

    }
}
// Load and decode the audio selected by the player.
async function loadAudioFile(event) {

    const file = event.target.files[0];

    // Stop if no file was selected.
    if (!file) return;

    // Prevent changing music during a game.
    if (state === 'playing' || state === 'paused') {
        setStatus('Finish the ritual before changing music.');
        event.target.value = '';
        return;
    }

    const uploadInput = document.querySelector('#audioUpload');
    const startButton = document.querySelector('#start');
    const audioInfo = document.querySelector('#audioInfo');

    uploadInput.disabled = true;
    startButton.disabled = true;

    setStatus('Reading audio file...');

    try {

        // Create the audio context if it does not exist.
        if (!audioContext) {

            audioContext = new (
                window.AudioContext ||
                window.webkitAudioContext
            )();

            master = audioContext.createGain();
            master.gain.value = 0.65;
            master.connect(audioContext.destination);
        }

        // Read the original file as binary data.
        const arrayBuffer = await file.arrayBuffer();

        // Decode the binary data into playable audio.
        const decodedAudio =
            await audioContext.decodeAudioData(arrayBuffer);

        // Extract the samples from the first audio channel.
        const samples = decodedAudio.getChannelData(0);

        // Store the decoded audio and its information.
        uploadedAudio = decodedAudio;
        uploadedFileName = file.name;
        audioSamples = samples;
        sampleRate = decodedAudio.sampleRate;
        analyzeAudio();

        // Display the audio information on the website.
        audioInfo.textContent =
            uploadedFileName +
            ' | ' +
            uploadedAudio.duration.toFixed(1) +
            ' seconds';

        // Print the audio information in the console.
        console.log('File name:', uploadedFileName);
        console.log('Duration:', uploadedAudio.duration);
        console.log('Sample rate:', sampleRate);
        console.log('Channels:', uploadedAudio.numberOfChannels);
        console.log('Total samples:', audioSamples.length);
        console.log('Audio samples:', audioSamples);

        setStatus('Audio loaded successfully.');

    } catch (error) {

        console.error(error);

        setStatus('Unable to decode this audio file.');

    } finally {

        uploadInput.disabled = false;
        startButton.disabled =
            !mode || loading ||
            state === 'playing' || state === 'paused';
    }
}

// Analyze audio energy and detect musical onsets.
function analyzeAudio() {

    beatTimes = [];
    audioEnergy = [];

    if (!audioSamples || !sampleRate) return;

    const frameSize = Math.floor(sampleRate * 0.02);

    // Calculate RMS energy for each audio frame.
    for (
        let i = 0;
        i + frameSize <= audioSamples.length;
        i += frameSize
    ) {
        let sum = 0;

        for (let j = 0; j < frameSize; j++) {
            const sample = audioSamples[i + j];
            sum += sample * sample;
        }

        audioEnergy.push(Math.sqrt(sum / frameSize));
    }

    let lastBeat = -Infinity;
    const minInterval = 0.65;

    // Detect sudden increases in audio energy.
    for (let i = 10; i < audioEnergy.length - 1; i++) {

        let average = 0;

        for (let j = i - 10; j < i; j++) {
            average += audioEnergy[j];
        }

        average /= 10;

        const time = i * frameSize / sampleRate;
        const current = audioEnergy[i];

        const isPeak =
            current >= audioEnergy[i - 1] &&
            current > audioEnergy[i + 1];

        if (
            isPeak &&
            current > average * 1.5 &&
            current > 0.015 &&
            time - lastBeat >= minInterval
        ) {
            beatTimes.push(time);
            lastBeat = time;
        }
    }

    console.log('Detected beats:', beatTimes.length);
    console.log('Beat times:', beatTimes);
}


function gotHands(results){hands=results;lastHand=performance.now();}
async function startGame(){
  if (!mode || state === 'playing' || state === 'paused') return;
  const btn=document.querySelector('#start');btn.disabled=true;
  try{
    if(!audioContext){audioContext=new (window.AudioContext||window.webkitAudioContext)();master=audioContext.createGain();master.gain.value=.65;master.connect(audioContext.destination);}
    await audioContext.resume();
    // Stop any lingering notes from the previous round.
    for(const node of runNodes){try{node.stop();}catch(e){}}runNodes=[];
    origin=audioContext.currentTime+.15;nextBeat=0;energy=hits=perfect=misses=0;trail=[];sparks=[];feedback='';feedbackUntil=0;targets=[];
    // Reset the forest for a new ritual.
restorationAmount = 0;
// Stop the previous uploaded soundtrack.
if (musicSource) {
    try {
        musicSource.stop();
    } catch (error) {}
    musicSource.disconnect();
    musicSource = null;
}

// Choose between uploaded music and the original soundtrack.
if (uploadedAudio) {

    duration = uploadedAudio.duration;

    // Create a playback source for the uploaded music.
    musicSource = audioContext.createBufferSource();

    musicSource.buffer = uploadedAudio;

    musicSource.connect(master);

    // Synchronize music playback with the game clock.
    musicSource.start(origin);

    // Generate fireflies using detected musical onsets.
    for (let i = 0; i < beatTimes.length; i++) {

        const time = beatTimes[i];

        // Leave enough time for the first and last targets.
        if (time < LEAD || time > duration - WINDOW) {
            continue;
        }

        let a = i * 0.79;

        let x = W / 2 + Math.sin(a) * W * 0.32;
        let y = H / 2 + Math.sin(a * 1.47 + 0.7) * H * 0.28;

        targets.push(
            new Firefly(
                x,
                y,
                time,
                musicalNotes[i % musicalNotes.length]
            )
        );
    }

} else {

    // Keep the original soundtrack as a backup.
    duration = originalDuration;

    for (let i = 0; i < 40; i++) {

        let a = i * 0.79;

        targets.push(
            new Firefly(
                W / 2 + Math.sin(a) * W * 0.32,
                H / 2 + Math.sin(a * 1.47 + 0.7) * H * 0.28,
                (4 + i * 2) * BEAT,
                musicalNotes[i % musicalNotes.length]
            )
        );
    }
}

// Generate different note types before gameplay.
generateAdvancedNotes();
state = 'playing';
document.querySelector('#audioUpload').disabled = true;

document.querySelector('#camera').disabled = true;
document.querySelector('#mouse').disabled = true;

// Enable the pause button when the ritual begins.
document.querySelector('#pause').disabled = false;
document.querySelector('#pause').textContent = 'Pause';

setStatus('Follow the light.');  }catch(e){console.error(e);setStatus('Audio could not start. Try again.');btn.disabled=false;}
}

// Pause or resume both the music and the game.
async function togglePause() {

    const pauseButton = document.querySelector('#pause');

    if (state === 'playing') {

        await audioContext.suspend();

        state = 'paused';

        pauseButton.textContent = 'Resume';

        setStatus('Ritual paused.');

    } else if (state === 'paused') {

        await audioContext.resume();

        state = 'playing';

        pauseButton.textContent = 'Pause';

        setStatus('Follow the light.');
    }
}

// Schedule sound against the audio clock, rather than frameCount.
function tone(freq,when,length,volume,type='sine'){
  let osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=type;osc.frequency.value=freq;
  gain.gain.setValueAtTime(.0001,when);gain.gain.exponentialRampToValueAtTime(volume,when+.018);gain.gain.exponentialRampToValueAtTime(.0001,when+length);
  osc.connect(gain);gain.connect(master);osc.start(when);osc.stop(when+length+.03);runNodes.push(osc);
  osc.onended=()=>{osc.disconnect();gain.disconnect();runNodes=runNodes.filter(n=>n!==osc);};
}

function scheduleMusic(t){

  // Do not generate background music when custom audio is selected.
if (uploadedAudio) return;
  const melody=[0,2,3,4,3,2,1,2,0,3,4,6,5,3,2,1];
  while(nextBeat<totalBeats+4 && nextBeat*BEAT<t+.16){
    const when=origin+nextBeat*BEAT;
    if(when>=audioContext.currentTime){
      tone(musicalNotes[melody[nextBeat%melody.length]],when,.52,.065);
      if(nextBeat%4===0)tone(musicalNotes[[0,3,4,2][Math.floor(nextBeat/4)%4]]/2,when,1.8,.08);
    }nextBeat++;
  }
}
class Firefly{
  constructor(x,y,time,freq){this.x=x;this.y=y;this.time=time;this.freq=freq;this.done=false;}
  display(t){
    let remaining=this.time-t;if(this.done||remaining>LEAD||remaining< -WINDOW)return;
    glow(this.x,this.y,85,color(255,218,105));noStroke();fill(255,244,176);circle(this.x,this.y,12);
    noFill();stroke(255,230,150,180);strokeWeight(1.5);circle(this.x,this.y,RADIUS*2);
    let r=RADIUS+max(0,remaining/LEAD)*92;stroke(255,241,190,210);strokeWeight(2);circle(this.x,this.y,r*2);
  }
  judge(t,p){
    if(this.done)return;
    let delta=t-this.time;
    if(delta>WINDOW){this.done=true;misses++;feedback='Miss';feedbackUntil=t+.55;return;}
    if(p&&Math.abs(delta)<=WINDOW&&dist(p.x,p.y,this.x,this.y)<=RADIUS){
      this.done=true;hits++;let good=Math.abs(delta)<=.10;if(good)perfect++;
      energy+=good?1:.65;feedback=good?'Perfect':'Good';feedbackUntil=t+.65;
      // Only play generated notes with the original soundtrack.
if (!uploadedAudio) {
    tone(this.freq * 2, audioContext.currentTime + .005, .65, .13);
}
      for(let i=0;i<24;i++)sparks.push({x:this.x,y:this.y,vx:random(-3,3),vy:random(-3,3),life:1});
    }
  }
}

// A firefly that requires continuous fingertip contact.
class HoldNote extends Firefly {

    constructor(x, y, time, freq) {
        super(x, y, time, freq);

        this.duration = HOLD_DURATION;
        this.started = false;
        this.lastContact = time;
        this.startDelta = 0;
    }

    display(t) {

        let remaining = this.time - t;

        if (this.done || remaining > LEAD) return;

        glow(this.x, this.y, 100, color(130, 255, 210));

        noFill();
        stroke(130, 255, 210);
        strokeWeight(2);

        circle(this.x, this.y, HOLD_RADIUS * 2);

        if (!this.started) {

            let r = HOLD_RADIUS + max(0, remaining / LEAD) * 92;
            circle(this.x, this.y, r * 2);

        } else {

            // Draw the remaining hold duration.
            let progress = constrain(
                (t - this.time) / this.duration, 0, 1
            );

            strokeWeight(5);

            arc(
                this.x, this.y,
                HOLD_RADIUS * 2.4,
                HOLD_RADIUS * 2.4,
                -HALF_PI,
                -HALF_PI + TWO_PI * progress
            );
        }

        noStroke();
        fill(180, 255, 220);
        circle(this.x, this.y, 12);

        textAlign(CENTER);
        textSize(12);
        text('HOLD', this.x, this.y + 5 + HOLD_RADIUS);
    }

   
judge(t, points) {

    if (this.done || t < this.time - WINDOW) return;

    // Expand the hit area after the note is activated.
    let activeRadius = this.started
        ? HOLD_ACTIVE_RADIUS
        : HOLD_RADIUS;

    let touching = points.some(p =>
        dist(p.x, p.y, this.x, this.y) <= activeRadius
    );

    if (!this.started) {

        if (t > this.time + WINDOW) {
            finishAdvancedNote(this, t, false);
            return;
        }

        if (touching) {
            this.started = true;
            this.startDelta = t - this.time;
            this.lastContact = t;
        }

    } else {

        // Update contact time when the fingertip is nearby.
        if (touching) {
            this.lastContact = t;
        }

        // Only fail after a sustained loss of contact.
        if (t - this.lastContact > TRACKING_TOLERANCE) {
            finishAdvancedNote(this, t, false);
            return;
        }

        // Allow completion even during a brief tracking loss.
        if (t >= this.time + this.duration) {
            finishAdvancedNote(this, t, true);
        }
    }
}

}


// Two fireflies that must be touched simultaneously.
class DoubleNote extends Firefly {

    constructor(x, y, time, freq) {

    super(x, y, time, freq);

    this.x2 = W - x;
    this.y2 = y;

    // Keep the two targets far enough apart.
    if (Math.abs(this.x2 - this.x) < 180) {
        this.x = W * 0.30;
        this.x2 = W * 0.70;
    }

    // Remember when each target was last touched.
    this.firstHitTime = -Infinity;
    this.secondHitTime = -Infinity;
}

    display(t) {

        let remaining = this.time - t;

        if (
            this.done ||
            remaining > LEAD ||
            remaining < -DOUBLE_WINDOW
        ) return;

        stroke(210, 160, 255, 100);
        strokeWeight(2);

        line(this.x, this.y, this.x2, this.y2);

        let positions = [
            { x: this.x, y: this.y },
            { x: this.x2, y: this.y2 }
        ];

        for (let p of positions) {

            glow(p.x, p.y, 90, color(210, 160, 255));

            noFill();
            stroke(210, 160, 255);
            strokeWeight(2);

            circle(p.x, p.y, RADIUS * 2);

            let r = RADIUS + max(0, remaining / LEAD) * 92;

            circle(p.x, p.y, r * 2);

            noStroke();
            fill(235, 200, 255);

            circle(p.x, p.y, 12);
        }
    }

    
judge(t, points) {

    if (this.done) return;

    let delta = t - this.time;

    // Use a wider timing window.
    if (delta > DOUBLE_WINDOW) {
        finishAdvancedNote(this, t, false);
        return;
    }

    if (Math.abs(delta) > DOUBLE_WINDOW) return;

    // Require two detected hands.
    if (points.length < 2) return;

    let first = points.some(p =>
        dist(p.x, p.y, this.x, this.y)
        <= DOUBLE_RADIUS
    );

    let second = points.some(p =>
        dist(p.x, p.y, this.x2, this.y2)
        <= DOUBLE_RADIUS
    );

    // Remember recent contact with each target.
    if (first) {
        this.firstHitTime = t;
    }

    if (second) {
        this.secondHitTime = t;
    }

    // Allow a small timing difference between hands.
    let firstValid =
        t - this.firstHitTime <= DOUBLE_SYNC_TOLERANCE;

    let secondValid =
        t - this.secondHitTime <= DOUBLE_SYNC_TOLERANCE;

    if (firstValid && secondValid) {

        this.startDelta = delta;

        finishAdvancedNote(this, t, true);
    }
}

}


// A moving firefly that guides the player's fingertip.
class SliderNote extends Firefly {

    constructor(x, y, time, freq) {
        super(x, y, time, freq);

        this.duration = SLIDER_DURATION;
        this.started = false;
        this.lastContact = time;
        this.startDelta = 0;
        // Store the successfully tracked slider progress.
this.completedProgress = 0;

        let direction = x < W / 2 ? 1 : -1;

        this.endX = constrain(x + direction * 220, 80, W - 80);
        this.endY = constrain(y + 100, 100, H - 100);

        this.controlX = (x + this.endX) / 2;
        this.controlY = constrain(y - 160, 80, H - 80);
    }

    // Calculate a position along a quadratic Bezier curve.
    getPosition(progress) {

        let u = constrain(progress, 0, 1);
        let v = 1 - u;

        return {

            x: v * v * this.x
                + 2 * v * u * this.controlX
                + u * u * this.endX,

            y: v * v * this.y
                + 2 * v * u * this.controlY
                + u * u * this.endY
        };
    }

   
display(t) {

    let remaining = this.time - t;

    if (this.done || remaining > LEAD) return;

    let progress = constrain(
        (t - this.time) / this.duration, 0, 1
    );

    let completed = this.completedProgress;

    push();

    // Draw the remaining path as a dashed line.
    noFill();
    stroke(130, 210, 255, 170);
    strokeWeight(2);

    drawingContext.setLineDash([7, 9]);

    beginShape();

    for (let i = 0; i <= 80; i++) {

        let u = lerp(completed, 1, i / 80);
        let p = this.getPosition(u);

        vertex(p.x, p.y);
    }

    endShape();

    // Reset the dashed line style.
    drawingContext.setLineDash([]);

    // Draw the completed path as a glowing solid line.
    if (completed > 0) {

        stroke(130, 210, 255, 35);
        strokeWeight(18);

        beginShape();

        for (let i = 0; i <= 80; i++) {

            let p = this.getPosition(
                completed * i / 80
            );

            vertex(p.x, p.y);
        }

        endShape();

        stroke(190, 240, 255);
        strokeWeight(3);

        beginShape();

        for (let i = 0; i <= 80; i++) {

            let p = this.getPosition(
                completed * i / 80
            );

            vertex(p.x, p.y);
        }

        endShape();
    }

    // Draw the moving slider target.
    let p = this.getPosition(progress);

    glow(p.x, p.y, 95, color(130, 210, 255));

    noFill();
    stroke(130, 210, 255);
    strokeWeight(2);

    circle(p.x, p.y, SLIDER_RADIUS * 2);

    // Draw the approaching ring before activation.
    if (!this.started) {

        let r = SLIDER_RADIUS
            + max(0, remaining / LEAD) * 92;

        circle(this.x, this.y, r * 2);
    }

    noStroke();
    fill(200, 240, 255);

    circle(p.x, p.y, 14);

    pop();
}


    
judge(t, points) {

    if (this.done || t < this.time - WINDOW) return;

    if (!this.started) {

        if (t > this.time + WINDOW) {
            finishAdvancedNote(this, t, false);
            return;
        }

        // Keep the initial hit detection accurate.
        let touching = points.some(p =>
            dist(p.x, p.y, this.x, this.y)
            <= SLIDER_RADIUS
        );

        if (touching) {
            this.started = true;
            this.startDelta = t - this.time;
            this.lastContact = t;
        }

    } else {

        let progress = constrain(
            (t - this.time) / this.duration, 0, 1
        );

        let position = this.getPosition(progress);

        // Use a larger tracking area after activation.
        let touching = points.some(p =>
            dist(p.x, p.y, position.x, position.y)
            <= SLIDER_ACTIVE_RADIUS
        );

        if (touching) {

    this.lastContact = t;

    // Update the successfully completed path.
    this.completedProgress = Math.max(
        this.completedProgress,
        progress
    );
}

        // Ignore short tracking interruptions.
        if (t - this.lastContact > TRACKING_TOLERANCE) {
            finishAdvancedNote(this, t, false);
            return;
        }

        // Complete the slider with tracking tolerance.
        if (progress >= 1) {
            finishAdvancedNote(this, t, true);
        }
    }
}

}

// Handle scoring and feedback for advanced notes.
function finishAdvancedNote(note, t, success) {

    if (note.done) return;

    note.done = true;

    if (!success) {

        misses++;
        feedback = 'Miss';
        feedbackUntil = t + 0.55;

        return;
    }

    hits++;

    let isPerfect = Math.abs(note.startDelta) <= 0.10;

    if (isPerfect) perfect++;

    energy += isPerfect ? 1 : 0.65;

    feedback = isPerfect ? 'Perfect' : 'Good';
    feedbackUntil = t + 0.65;

    if (!uploadedAudio) {

        tone(
            note.freq * 2,
            audioContext.currentTime + 0.005,
            0.65,
            0.13
        );
    }

    let positions = [{ x: note.x, y: note.y }];

    if (note instanceof DoubleNote) {

        positions.push({
            x: note.x2,
            y: note.y2
        });
    }

    if (note instanceof SliderNote) {

        positions = [{
            x: note.endX,
            y: note.endY
        }];
    }

    for (let p of positions) {

        for (let i = 0; i < 24; i++) {

            sparks.push({
                x: p.x,
                y: p.y,
                vx: random(-3, 3),
                vy: random(-3, 3),
                life: 1
            });
        }
    }
}

// Convert some single notes into advanced rhythm notes.
function generateAdvancedNotes() {

    let newTargets = [];

    for (let i = 0; i < targets.length; i++) {

        let f = targets[i];

        let nextTime = i + 1 < targets.length
            ? targets[i + 1].time
            : duration;

        let availableTime = nextTime - f.time;

        let note = f;

        // Keep the first few notes simple.
        if (i >= 4) {

            if (i % 8 === 4 &&
                availableTime >= HOLD_DURATION + WINDOW) {

                note = new HoldNote(
                    f.x, f.y, f.time, f.freq
                );

            } else if (i % 8 === 6 &&
                availableTime >= SLIDER_DURATION + WINDOW) {

                note = new SliderNote(
                    f.x, f.y, f.time, f.freq
                );

            } else if (i % 8 === 2 && mode === 'hand') {

                note = new DoubleNote(
                    f.x, f.y, f.time, f.freq
                );
            }
        }

        // Reserve enough time to complete long notes.
        if (i >= 4 && note === f) {

            let longDuration = i % 8 === 4
                ? HOLD_DURATION
                : i % 8 === 6
                    ? SLIDER_DURATION
                    : 0;

            if (longDuration > 0 &&
                f.time + longDuration + WINDOW < duration) {

                if (i % 8 === 4) {

                    note = new HoldNote(
                        f.x, f.y, f.time, f.freq
                    );

                } else {

                    note = new SliderNote(
                        f.x, f.y, f.time, f.freq
                    );
                }

                // Remove overlapping notes during the long note.
                while (
                    i + 1 < targets.length &&
                    targets[i + 1].time <
                    f.time + longDuration + WINDOW
                ) {
                    i++;
                }
            }
        }

        newTargets.push(note);
    }

    targets = newTargets;

    console.log('Generated rhythm notes:', targets);
}

function glow(x,y,size,c){noStroke();for(let i=8;i>=1;i--){fill(red(c),green(c),blue(c),12);circle(x,y,size*i/8);}}

// Draw the forest and gradually restore its light.
function forest() {

    background(5, 15, 28);

    // Calculate the restoration level from prayer energy.
    let power = constrain(
        energy / Math.max(1, targets.length),
        0, 1
    );

    let targetRestoration = 0;

    if (state === 'playing') {

        targetRestoration = power * 0.35;

    } else if (state === 'ended') {

        targetRestoration = 1;
    }

    // Smoothly transition between the two illustrations.
    restorationAmount = lerp(
        restorationAmount,
        targetRestoration,
        0.018
    );

    // Draw the original forest.
    push();
    noTint();
    image(forestOriginal, 0, 0, W, H);
    pop();

    // Blend in the restored forest.
    push();
    tint(255, restorationAmount * 255);
    image(forestRestored, 0, 0, W, H);
    pop();

    // Keep the mirrored webcam visible during interaction.
    if (
        mode === 'hand' &&
        video &&
        video.elt.readyState >= 2 &&
        state !== 'ended'
    ) {

        push();

        translate(W, 0);
        scale(-1, 1);

        // Convert the percentage into p5.js alpha values.
tint(255, map(cameraOpacity, 0, 100, 0, 255));
        image(video, 0, 0, W, H);

        pop();
    }

    // Add subtle animated fireflies.
    noStroke();

    for (let s of stars) {

        let brightness =
            45 + 40 * sin(frameCount * 0.025 + s.p);

        fill(235, 220, 135, brightness);
        circle(s.x, s.y, s.r);
    }
}


// Get all active cursor positions.
function getCursors() {

    // Mouse mode returns one cursor.
    if (mode === 'mouse') {

        if (
            mouseX >= 0 && mouseX <= W &&
            mouseY >= 0 && mouseY <= H
        ) {
            return [{ x: mouseX, y: mouseY }];
        }

        return [];
    }

    // Hand mode returns multiple fingertip positions.
    if (
        mode === 'hand' &&
        hands.length &&
        performance.now() - lastHand < 350
    ) {

        let positions = [];

        for (let hand of hands) {

            let p = hand.keypoints[8];

            if (
                p &&
                Number.isFinite(p.x) &&
                Number.isFinite(p.y)
            ) {

                positions.push({
                    x: W - p.x * W / video.width,
                    y: p.y * H / video.height
                });
            }
        }

        return positions;
    }

    return [];
}

function draw(){

  // Freeze the game visuals while the audio clock is paused.
if (state === 'paused') {
    return;
}
  forest();

// Update all active fingertip positions.
cursors = getCursors();

// Keep the original cursor for compatibility.
cursor = cursors[0] || null;
  if(cursor){trail.push({...cursor});if(trail.length>18)trail.shift();}else trail=[];
  let t=state==='playing'?audioContext.currentTime-origin:0;

if (state === 'playing') {

    scheduleMusic(t);

    
for (let f of targets) {

    // Advanced notes need all fingertip positions.
    if (
        f instanceof HoldNote ||
        f instanceof DoubleNote ||
        f instanceof SliderNote
    ) {

        f.judge(t, cursors);

    } else {

        // Keep the original single-note interaction.
        if (cursors.length > 0) {

            for (let p of cursors) {

                f.judge(t, p);
            }

        } else {

            f.judge(t, null);
        }
    }

    f.display(t);
}


    // Check whether the music has finished.
    if (t >= duration) {

        state = 'ended';
        document.querySelector('#audioUpload').disabled = false;

        document.querySelector('#start').disabled = false;
        document.querySelector('#start').textContent = 'Begin again';

        document.querySelector('#camera').disabled = false;
        document.querySelector('#mouse').disabled = false;

        // Disable the pause button when the game ends.
        document.querySelector('#pause').disabled = true;
        document.querySelector('#pause').textContent = 'Pause';

        setStatus('Ritual complete.');
    }
}

  for(let i=sparks.length-1;i>=0;i--){let s=sparks[i];s.x+=s.vx;s.y+=s.vy;s.life-=.025;noStroke();fill(255,220,120,max(0,s.life)*220);circle(s.x,s.y,3);if(s.life<=0)sparks.splice(i,1);}
  for(let i=0;i<trail.length;i++){noStroke();fill(170,255,220,i/trail.length*110);circle(trail[i].x,trail[i].y,3+i*.6);}
// Draw a glowing cursor for each detected fingertip.
for (let i = 0; i < cursors.length; i++) {

    let p = cursors[i];

    let cursorColor = i === 0
        ? color(130, 255, 210)
        : color(210, 160, 255);

    glow(p.x, p.y, 50, cursorColor);

    noFill();
    stroke(cursorColor);
    strokeWeight(1.5);

    circle(p.x, p.y, 20);
}
  let power = constrain(energy / Math.max(1, targets.length), 0, 1);glow(W-65,65,45+power*100,color(255,220,100));noStroke();fill(130+power*125,120+power*120,90);circle(W-65,65,14+power*30);
  fill(220,230,210);textSize(13);
  textAlign(CENTER);
  text('PRAYER ENERGY', W - 65, 120);
  textAlign(CENTER);
  text('FIREFLY SYMPHONY', W / 2, 32);
  if(state==='playing'){
    if(t<feedbackUntil){textAlign(CENTER);textSize(26);fill(255,235,170);text(feedback,W/2,65);}
    noStroke();fill(255,35);rect(25,H-22,W-50,3);fill(240,220,150);rect(25,H-22,(W-50)*constrain(t/duration,0,1),3);
    if(mode==='hand'&&!cursor){textAlign(CENTER);textSize(16);fill(220);text('Show your index finger to the camera',W/2,H-48);}
  }else{
    noStroke();fill(5,12,22,205);
    
    // Only show the dark overlay before gameplay.
if (state !== 'ended') {
    rect(0, H * 0.30, W, H * 0.40);
}

push();

textAlign(CENTER);

// Handwritten title
fill(255, 235, 180);
textFont('Tangerine');
textStyle(BOLD);
textSize(64);

text(
    state === 'ended'
        ? 'The ritual is complete'
        : 'Follow the fireflies',
    W / 2,
    H / 2 - 25
);

// Handwritten description
fill(220, 230, 220);
textFont('Caveat');
textStyle(NORMAL);
textSize(24);

text(
    state === 'ended'
        ? `${hits} / ${targets.length} lights • ${perfect} perfect • ${misses} missed`
        : 'Choose an input mode and begin the ritual.',
    W / 2,
    H / 2 + 25
);

pop();

  }
}