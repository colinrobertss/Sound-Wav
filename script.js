const audioInput = document.getElementById("audio");
let noise = new SimplexNoise();
const area = document.getElementById("visualiser");
const label = document.getElementById("label");
audioInput.addEventListener("change", setAudio, false);
let audio = new Audio("Still.mp3");

function setAudio() {
  audio.pause();
  const audioFile = this.files[0];
  if (audioFile.name.includes(".mp3")) {
    const audioURL = URL.createObjectURL(audioFile);
    audio = new Audio(audioURL);
    clearScene();
    startVis();
  } else {
    alert("Invalid File Type!");
  }
}

area.addEventListener("click", () => {
  if (audio.paused) {
    audio.play();
    label.style.display = "none";
  } else {
    audio.pause();
    label.style.display = "flex";
  }
});

startVis();

function clearScene() {
  const canvas = area.firstElementChild;
  area.removeChild(canvas);
}

function startVis() {
  const context = new AudioContext();
  const src = context.createMediaElementSource(audio);
  const analyser = context.createAnalyser();
  src.connect(analyser);
  analyser.connect(context.destination);
  analyser.fftSize = 512;
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.z = 100;
  scene.add(camera);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  // Background is also black to match initial state

  area.appendChild(renderer.domElement);
  const geometry = new THREE.IcosahedronGeometry(20, 3);
  const material = new THREE.MeshLambertMaterial({
    color: "#ffffff", // Base color
    emissive: "#000000", // Starts as black
    emissiveIntensity: 0.5,
    wireframe: true,
  });
  const sphere = new THREE.Mesh(geometry, material);

  const light = new THREE.DirectionalLight("#ffffff", 0.8);
  light.position.set(0, 50, 100);
  scene.add(light);
  scene.add(sphere);

  window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  // Expanded colors: red, orange, yellow, green, cyan, blue, purple
  const colors = [
    0xff0000, // Red
    0xff8000, // Orange
    0xffff00, // Yellow
    0x00ff00, // Green
    0x00ffff, // Cyan
    0x0000ff, // Blue
    0x8000ff, // Purple
  ];

  function render() {
    if (!audio.paused) {
      analyser.getByteFrequencyData(dataArray);

      const avgFrequency = avg(dataArray); // Average intensity of the entire frequency range
      const frequencyFactor = avgFrequency / 256; // Normalize to [0, 1]

      // Interpolate the color based on frequency
      const interpolatedColor = interpolateColor(colors, frequencyFactor);
      material.emissive.setHex(interpolatedColor);

      WarpSphere(sphere, modulate(frequencyFactor, 0, 1, 0, 8));
    } else {
      material.emissive.setHex(0x000000); // Reset to black when paused
    }

    sphere.rotation.x += 0.001;
    sphere.rotation.y += 0.003;
    sphere.rotation.z += 0.005;

    requestAnimationFrame(render);
    renderer.render(scene, camera);
  }

  function interpolateColor(colors, factor) {
    const colorIndex = Math.floor(factor * (colors.length - 1));
    const color1 = colors[colorIndex];
    const color2 = colors[Math.min(colorIndex + 1, colors.length - 1)];
    const localFactor = factor * (colors.length - 1) - colorIndex;

    const r1 = (color1 >> 16) & 0xff;
    const g1 = (color1 >> 8) & 0xff;
    const b1 = color1 & 0xff;

    const r2 = (color2 >> 16) & 0xff;
    const g2 = (color2 >> 8) & 0xff;
    const b2 = color2 & 0xff;

    const r = Math.round(r1 + localFactor * (r2 - r1));
    const g = Math.round(g1 + localFactor * (g2 - g1));
    const b = Math.round(b1 + localFactor * (b2 - b1));

    return (r << 16) | (g << 8) | b;
  }

  function WarpSphere(mesh, freqFactor) {
    mesh.geometry.vertices.forEach(function (vertex, i) {
      const offset = mesh.geometry.parameters.radius;
      const amp = 5;
      const time = window.performance.now();
      vertex.normalize();
      const rf = 0.00001;

      const distance =
        offset +
        noise.noise3D(
          vertex.x + time * rf * 4,
          vertex.y + time * rf * 6,
          vertex.z + time * rf * 7
        ) *
          amp *
          freqFactor;

      vertex.multiplyScalar(distance);
    });
    mesh.geometry.verticesNeedUpdate = true;
    mesh.geometry.normalsNeedUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeFaceNormals();
  }

  render();
}

// Helper functions
function fractionate(val, minVal, maxVal) {
  return (val - minVal) / (maxVal - minVal);
}

function modulate(val, minVal, maxVal, outMin, outMax) {
  const fr = fractionate(val, minVal, maxVal);
  const delta = outMax - outMin;
  return outMin + fr * delta;
}

function avg(arr) {
  const total = arr.reduce(function (sum, b) {
    return sum + b;
  });
  return total / arr.length;
}

function max(arr) {
  return arr.reduce(function (a, b) {
    return Math.max(a, b);
  });
}
