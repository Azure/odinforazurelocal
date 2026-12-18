const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../vendor/three-0.128.0.min.js');

const source = fs.readFileSync(path.join(__dirname, '..', 'sizer', 'rack3d.js'), 'utf8');

// Build the real scene graph without starting a WebGL render loop.
function render(config) {
    const scene = new THREE.Scene();
    const elements = {};
    const context = {
        THREE,
        document: {
            getElementById(id) { return elements[id] ??= { style: {} }; },
            createElement() { return { getContext: () => ({ clearRect() {}, fillText() {} }) }; }
        },
        _rack3d: {
            initialized: true, scene, camera: new THREE.PerspectiveCamera(),
            controls: { target: new THREE.Vector3(), update() {} },
            azureLogoTexture: new THREE.Texture()
        }
    };
    vm.runInNewContext(source, context);
    context.renderRack3D(config);
    return {
        scene, context, racks: scene.children.filter(obj => obj.isGroup),
        used: elements['rack-viz-used-u'].textContent
    };
}

test('refresh disposes shared geometry, materials and label textures once but retains the logo', () => {
    const { scene, context } = render({ nodeCount: 2 });
    const sprite = scene.children.find(obj => obj.isSprite);
    const face = scene.children.find(obj => obj.isGroup).children.find(obj => obj.material.map &&
        obj.material.map !== context._rack3d.azureLogoTexture);
    const extra = new THREE.MeshBasicMaterial({ map: face.material.map });
    scene.add(new THREE.Mesh(face.geometry, [face.material, extra]));
    const resources = [sprite.material, sprite.material.map, face.geometry, face.material,
        face.material.map, extra, context._rack3d.azureLogoTexture, sprite.geometry];
    const counts = resources.map(() => 0);
    resources.forEach((resource, i) => resource.addEventListener('dispose', () => counts[i]++));
    context.renderRack3D({ nodeCount: 1 });
    assert.deepEqual(counts, [1, 1, 1, 1, 1, 1, 0, 0]);
    assert.equal(sprite.parent, null);
});

test('servers start at U1 or directly above a 5U SAN, counting FC and single ToRs', () => {
    for (const [clusterType, firstU, used] of [
        ['standard', 1, '7U used'],
        ['rack-aware-san', 6, '22U used']
    ]) {
        const { racks, used: actual } = render({ clusterType, nodeCount: 2, disaggStorageType: 'fc_san' });
        assert.equal(actual, used);
        for (const rack of racks) {
            const server = rack.children.find(obj => obj.material.color.getHex() === 0xaaaaaa);
            assert.ok(Math.abs(server.position.y - (0.06 + firstU * 0.04445)) < 1e-8);
        }
    }
});

test('occupied units exclude requested servers that would overlap the switches', () => {
    // Only 19 complete 2U servers fit under two ToRs and one BMC.
    assert.equal(render({ nodeCount: 20 }).used, '41U used');
});

test('two-row uplinks start at real QSFP ports, including a rotated single-ToR rack', () => {
    const { scene, racks, used } = render({ clusterType: 'disaggregated', nodeCount: 9, disaggRackCount: 5 });
    assert.equal(used, '57U used');
    const starts = scene.children.map(obj => obj.geometry?.parameters?.path)
        .filter(line => line && line.v1.z !== line.v2.z && line.v1.y < 2)
        .map(line => line.v1);
    assert.equal(starts.length, 9);
    assert.equal(racks.filter(rack => rack.rotation.y === Math.PI).length, 2);
    for (const rack of racks) {
        const ports = rack.children.filter(obj => obj.geometry.parameters?.width === 0.016 &&
            obj.geometry.parameters.height === 0.012);
        assert.ok(ports.length === 4 || ports.length === 8);
        for (let i = 0; i < ports.length; i += 4) {
            const port = ports[i + (i === 0 ? 2 : 3)].getWorldPosition(new THREE.Vector3());
            assert.equal(starts.filter(start => start.distanceTo(port) < 1e-8).length, 1);
        }
    }
});
