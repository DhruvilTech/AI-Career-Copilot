// Optimized lightweight 3D avatar (low CPU)
// Smart rendering: renders only when needed

(function () {
    let scene, camera, renderer;
    let headMesh, mouthMesh;
    let isTalking = false;
    let running = false;
    let lastFrameTime = 0;

    const FPS = 24; // slightly smoother
    const FRAME_INTERVAL = 1000 / FPS;

    function initAvatar(canvasEl) {
        if (!window.THREE || !canvasEl) {
            console.warn("Three.js missing — avatar disabled.");
            return;
        }

        const width = canvasEl.clientWidth || 300;
        const height = canvasEl.clientHeight || 300;

        renderer = new THREE.WebGLRenderer({
            canvas: canvasEl,
            alpha: true,
            antialias: true, // we want some antialiasing for premium look
            powerPreference: "default",
        });

        renderer.setSize(width, height);
        renderer.setPixelRatio(window.devicePixelRatio > 1 ? 2 : 1); // clean look

        scene = new THREE.Scene();

        camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
        camera.position.set(0, 0.1, 3.2);

        // Softer lighting
        const ambient = new THREE.AmbientLight(0xffffff, 0.9);
        scene.add(ambient);

        const light = new THREE.DirectionalLight(0xffffff, 0.8);
        light.position.set(1, 2, 3);
        scene.add(light);

        // HEAD
        const headGeom = new THREE.SphereGeometry(1, 32, 32);
        const headMat = new THREE.MeshStandardMaterial({
            color: 0x60A5FA, // nice blue hue
            roughness: 0.3,
            metalness: 0.1,
        });
        headMesh = new THREE.Mesh(headGeom, headMat);
        scene.add(headMesh);

        // Eyes
        const eyeGeom = new THREE.SphereGeometry(0.09, 16, 16);
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a }); // dark slate

        const leftEye = new THREE.Mesh(eyeGeom, eyeMat);
        leftEye.position.set(-0.32, 0.3, 0.9);
        const rightEye = new THREE.Mesh(eyeGeom, eyeMat);
        rightEye.position.set(0.32, 0.3, 0.9);

        scene.add(leftEye);
        scene.add(rightEye);

        // Mouth
        const mouthGeom = new THREE.BoxGeometry(0.8, 0.12, 0.3);
        const mouthMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
        mouthMesh = new THREE.Mesh(mouthGeom, mouthMat);
        mouthMesh.position.set(0, -0.25, 0.95);
        scene.add(mouthMesh);

        window.addEventListener("resize", () => handleResize(canvasEl));

        startLoop();
    }

    function handleResize(canvasEl) {
        if (!renderer || !camera) return;
        const width = canvasEl.clientWidth || 300;
        const height = canvasEl.clientHeight || 300;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    }

    function setTalking(talking) {
        isTalking = !!talking;
        if (talking) startLoop(); // wake avatar when speaking
    }

    function startLoop() {
        if (running) return;
        running = true;
        requestAnimationFrame(loop);
    }

    function stopLoop() {
        running = false;
    }

    function loop(time) {
        if (!running) return;

        if (time - lastFrameTime < FRAME_INTERVAL) {
            requestAnimationFrame(loop);
            return;
        }
        lastFrameTime = time;

        animate(time * 0.001);
        renderer.render(scene, camera);

        if (!isTalking) {
            setTimeout(stopLoop, 1500);
        } else {
            requestAnimationFrame(loop);
        }
    }

    function animate(t) {
        if (headMesh) {
            headMesh.rotation.y = Math.sin(t * 0.5) * 0.1;
            headMesh.rotation.x = Math.sin(t * 0.3) * 0.05;
        }

        if (mouthMesh) {
            const talkAmp = isTalking ? 0.7 : 0.05;
            const osc = Math.abs(Math.sin(t * 12));
            mouthMesh.scale.y = 1 + talkAmp * osc;
        }
    }

    window.Avatar3D = {
        initAvatar,
        setTalking,
    };
})();
