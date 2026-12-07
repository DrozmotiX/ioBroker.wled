const { expect } = require('chai');

const { createAdapter, IP } = require('./helpers.js');
const stateAttr = require('../../lib/stateAttr.js');

describe('WLED adapter fixes for 0.11.0', () => {
    describe('websocket errors of a switched-off device are a warning once (#981)', () => {
        let adapter;
        beforeEach(() => {
            adapter = createAdapter();
            adapter.devices = { [IP]: { name: 'Test', wsErrorWarned: false } };
        });

        it('logs the first error as warning and further errors as debug', () => {
            const error = new Error('WebSocket was closed before the connection was established');
            adapter.logWebsocketError(IP, error);
            adapter.logWebsocketError(IP, error);
            adapter.logWebsocketError(IP, error);
            expect(adapter.logs.error).to.have.length(0);
            expect(adapter.logs.warn).to.have.length(1);
            expect(adapter.logs.warn[0]).to.contain(IP);
            expect(adapter.logs.debug.filter(msg => msg.includes('Websocket connection error'))).to.have.length(2);
        });

        it('warns again after the device was connected in between', () => {
            const error = new Error('connect ECONNREFUSED');
            adapter.logWebsocketError(IP, error);
            adapter.devices[IP].wsErrorWarned = false; // set by the open handler
            adapter.logWebsocketError(IP, error);
            expect(adapter.logs.warn).to.have.length(2);
        });

        it('warns for a device the adapter does not know', () => {
            adapter.logWebsocketError('192.0.2.99', new Error('x'));
            expect(adapter.logs.warn).to.have.length(1);
        });
    });

    describe('effect options o1 to o3 and the nightlight mode are writable (#982)', () => {
        it('defines o1 to o3 as writable switches', () => {
            for (const key of ['o1', 'o2', 'o3']) {
                expect(stateAttr[key].type).to.equal('boolean');
                expect(stateAttr[key].write).to.equal(true);
            }
        });

        it('defines nl.mode as writable number from 0 to 3', () => {
            expect(stateAttr.mode.type).to.equal('number');
            expect(stateAttr.mode.write).to.equal(true);
            expect(stateAttr.mode.min).to.equal(0);
            expect(stateAttr.mode.max).to.equal(3);
        });
    });

    describe('udpn.sgrp and udpn.rgrp are writable (#983)', () => {
        it('defines send and receive groups as writable numbers from 0 to 255', () => {
            for (const key of ['sgrp', 'rgrp']) {
                expect(stateAttr[key].type).to.equal('number');
                expect(stateAttr[key].write).to.equal(true);
                expect(stateAttr[key].min).to.equal(0);
                expect(stateAttr[key].max).to.equal(255);
            }
        });
    });
});
