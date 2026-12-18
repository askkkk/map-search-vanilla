import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { LeafletMapAdapter } from '../public/assets/map/leaflet/leaflet-map-adapter.js';
import { KakaoMapAdapter } from '../public/assets/map/kakao/kakao-map-adapter.js';

class Point {
	constructor(lat, lng) { this.lat = lat; this.lng = lng; }
	equals(other) {
		return this.lat === (other.lat ?? other[0]) && this.lng === (other.lng ?? other[1]);
	}
}

for (const provider of ['leaflet', 'kakao']) {
	test(provider + ' 지도 SDK의 resize 이벤트와 중복 줌을 무시하고 실제 드래그·줌·검색 이동을 구분한다', async () => {
		const events = new EventEmitter();
		let center = new Point(37, 127);
		let level = 3;
		const map = Object.assign(events, {
			getCenter: () => center, getLevel: () => level, getZoom: () => level,
			whenReady(callback) { this.ready = callback; },
			setCenter(point) { center = point; },
			setView(coords) {
				center = new Point(...coords);
				this.ready?.();
				this.ready = null;
				this.emit('moveend');
			},
		});
		const layer = () => ({ addTo() {} });
		const leaflet = provider === 'leaflet';
		const adapter = leaflet
			? new LeafletMapAdapter({ map: () => map, tileLayer: layer, layerGroup: layer },
				{}, { initialZoom: level, addBasemap() {} })
			: new KakaoMapAdapter({
				Map: class { constructor() { return map; } }, LatLng: Point,
				event: { addListener(target, name, fn) { target.on(name, fn); } },
			}, {}, { initialLevel: level });
		const calls = [];
		await adapter.initialize(center);
		calls.push('ready');
		adapter.onDragStart(() => calls.push('cancel'));
		adapter.onDragEnd(() => calls.push('drag'));
		adapter.onZoomEnd(() => calls.push('zoom'));
		const zoom = leaflet ? 'zoomend' : 'zoom_changed';
		assert.equal(events.listenerCount('idle'), 0);
		for (let i = 0; i < 50; i++) {
			for (const event of ['resize', 'idle', 'tilesloaded', 'movestart', 'moveend', zoom]) events.emit(event);
		}
		assert.deepEqual(calls, ['ready']);
		events.emit('dragstart');
		events.emit('dragend');
		events.emit('moveend');
		events.emit('moveend');
		level++;
		events.emit(zoom);
		events.emit(zoom);
		assert.equal(adapter.moveToSearch({ lat: 37, lng: 127 }), false);
		assert.equal(adapter.moveToSearch({ lat: 37.5, lng: 127 }), true);
		assert.equal(adapter.moveToSearch({ lat: 37.5, lng: 127 }), false);
		assert.deepEqual(calls, ['ready', 'cancel', 'drag', 'zoom']);
	});
}
