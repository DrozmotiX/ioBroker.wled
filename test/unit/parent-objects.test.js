const { expect } = require('chai');

const { createAdapter, MAC, IP } = require('./helpers.js');

/**
 * @param {number} id Segment id
 * @returns {object} segment as reported by WLED
 */
function segment(id) {
    return {
        id,
        start: 0,
        stop: 10,
        on: true,
        bri: 100,
        col: [
            [255, 0, 0],
            [0, 0, 0],
            [0, 0, 0],
        ],
        fx: 0,
        pal: 0,
    };
}

/**
 * @returns {object} device data as reported by WLED
 */
function deviceData() {
    return {
        info: {
            mac: MAC,
            name: 'Test',
            ver: '0.15.0',
            leds: { count: 10 },
            wifi: { rssi: -50 },
            fs: { u: 20, t: 983, pmt: 0 },
            maps: [{ id: 0 }],
            um: [32],
            u: { AudioReactive: ['on'] },
        },
        state: {
            on: true,
            bri: 100,
            nl: { on: false },
            udpn: { send: true },
            AudioReactive: { on: true },
            seg: [segment(0)],
        },
        effects: ['Solid'],
        palettes: ['Default'],
    };
}

describe('Objects above nested states (#1007)', () => {
    let adapter;
    let created;

    beforeEach(() => {
        adapter = createAdapter();
        adapter.config = { Time_Sync: 30 };
        adapter.watchedDevices.add(IP);
        adapter.setTimeout = () => 0;
        adapter.clearTimeout = () => {};
        adapter.extendObjectAsync = async (id, obj) => {
            const existing = adapter.objects[id];
            adapter.objects[id] = { ...existing, ...obj, common: { ...existing?.common, ...obj.common } };
        };
        adapter.setStateChangedAsync = async () => {};
        adapter.setStateAsync = async () => {};
        adapter.getStateAsync = async () => null;
        adapter.subscribeStates = () => {};
        adapter.handleWebSocket = async () => {};

        created = [];
        const setObjectNotExists = adapter.setObjectNotExistsAsync;
        adapter.setObjectNotExistsAsync = async (id, obj) => {
            created.push(id);
            await setObjectNotExists(id, obj);
        };
    });

    /**
     * @returns {string[]} IDs that are missing above existing objects
     */
    function missingParents() {
        const missing = new Set();
        for (const id of Object.keys(adapter.objects)) {
            const parts = id.split('.');
            for (let level = 1; level < parts.length; level++) {
                const parent = parts.slice(0, level).join('.');
                if (!adapter.objects[parent]) {
                    missing.add(parent);
                }
            }
        }
        return [...missing];
    }

    it('creates every object above the states of a device', async () => {
        await adapter.handleBasicStates(IP, deviceData());
        expect(adapter.logs.error).to.deep.equal([]);
        expect(adapter.objects[`${MAC}.seg.0.col.0`].type).to.equal('state');
        expect(missingParents()).to.deep.equal([]);
    });

    it('creates folders for the nested values and keeps the known channels', async () => {
        await adapter.handleBasicStates(IP, deviceData());
        for (const id of ['AudioReactive', '_info.fs', '_info.maps', '_info.um', 'seg.0.col']) {
            expect(adapter.objects[`${MAC}.${id}`]?.type, id).to.equal('folder');
        }
        for (const id of ['_info', '_info.leds', '_info.wifi', '_info.u', 'nl', 'udpn', 'seg', 'seg.0', 'light']) {
            expect(adapter.objects[`${MAC}.${id}`]?.type, id).to.equal('channel');
        }
    });

    it('does not create a folder for an empty object', async () => {
        const data = deviceData();
        data.info.maps = [];
        data.state.AudioReactive = {};
        await adapter.handleBasicStates(IP, data);
        expect(adapter.objects).to.not.have.any.keys(`${MAC}._info.maps`, `${MAC}.AudioReactive`);
    });

    it('creates the folders of values that are reported later', async () => {
        const data = deviceData();
        delete data.state.AudioReactive;
        await adapter.handleBasicStates(IP, data);

        const update = deviceData();
        update.state.seg.push(segment(1));
        await adapter.handleStates(update, IP);
        expect(adapter.objects[`${MAC}.AudioReactive`]?.type).to.equal('folder');
        expect(adapter.objects[`${MAC}.seg.1.col`]?.type).to.equal('folder');
        expect(missingParents()).to.deep.equal([]);
    });

    it('creates the objects again, if a segment was removed and added again', async () => {
        adapter.delObjectAsync = async id => {
            for (const key of Object.keys(adapter.objects)) {
                if (key === id || key.startsWith(`${id}.`)) {
                    delete adapter.objects[key];
                }
            }
        };
        const both = deviceData();
        both.state.seg.push(segment(1));
        await adapter.handleBasicStates(IP, both);
        await adapter.handleStates(deviceData(), IP);
        expect(Object.keys(adapter.objects).filter(id => id.startsWith(`${MAC}.seg.1`))).to.deep.equal([]);

        const again = deviceData();
        again.state.seg.push({ ...segment(1), fx: 5 });
        await adapter.handleStates(again, IP);
        expect(adapter.objects[`${MAC}.seg.1.col`]?.type).to.equal('folder');
        expect(adapter.objects[`${MAC}.seg.1.last`]?.type).to.equal('channel');
        expect(adapter.objects[`${MAC}.seg.1.last.restore`]?.type).to.equal('state');
        expect(missingParents()).to.deep.equal([]);
    });

    it('creates the channel of the usermods, if their values are reported later', async () => {
        const data = deviceData();
        delete data.info.u;
        await adapter.handleBasicStates(IP, data);
        await adapter.handleStates(deviceData(), IP);
        expect(adapter.objects[`${MAC}._info.u`]?.type).to.equal('channel');
        expect(missingParents()).to.deep.equal([]);
    });

    it('creates the channel udpn, if the device does not report it', async () => {
        const data = deviceData();
        delete data.state.udpn;
        await adapter.handleBasicStates(IP, data);
        expect(adapter.objects[`${MAC}.udpn`]?.type).to.equal('channel');
        expect(missingParents()).to.deep.equal([]);
    });

    it('keeps an existing object and checks it only once', async () => {
        const id = `${MAC}.AudioReactive`;
        adapter.objects[id] = { type: 'channel', common: { name: 'My name' }, native: {} };
        await adapter.handleBasicStates(IP, deviceData());
        await adapter.handleStates(deviceData(), IP);
        expect(adapter.objects[id]).to.deep.equal({ type: 'channel', common: { name: 'My name' }, native: {} });
        expect(created.filter(item => item === id)).to.have.length(1);
    });
});
