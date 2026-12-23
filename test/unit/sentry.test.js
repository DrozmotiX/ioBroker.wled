const { expect } = require('chai');

const { createAdapter } = require('./helpers.js');
const ioPackage = require('../../io-package.json');

/**
 * Adapter instance whose Sentry plugin records the reported errors
 */
function createAdapterWithSentry() {
    const adapter = createAdapter();
    const reported = [];
    adapter.supportsFeature = () => true;
    adapter.getPluginInstance = () => ({
        getSentryObject: () => ({ captureException: error => reported.push(error) }),
    });
    adapter.extendObjectAsync = async () => {};
    adapter.setStateChangedAsync = async () => {};
    adapter.subscribeStates = () => {};
    return { adapter, reported };
}

describe('Sentry error reporting', () => {
    it('reports to the project the release workflow registers its releases in', () => {
        // The former server sentry.drozmotix.eu no longer accepts reports, .github/workflows uses sentry.iobroker.net
        const dsn = new URL(ioPackage.common.plugins.sentry.dsn);
        expect(dsn.protocol).to.equal('https:');
        expect(dsn.host).to.equal('sentry.iobroker.net');
        expect(dsn.pathname).to.equal('/27');
        expect(dsn.username).to.match(/^[0-9a-f]{32}$/);
        expect(dsn.password).to.equal('');
    });

    it('hands over a caught program error', () => {
        const { adapter, reported } = createAdapterWithSentry();
        adapter.errorHandler('[test]', new Error('boom'));
        expect(reported).to.have.length(1);
        expect(reported[0]).to.contain('boom');
    });

    // Reports of v0.5.9: "State attribute definition missing for : liveseg / 0 / c3"
    it('does not report the attributes liveseg, 0 and c3', async () => {
        const { adapter, reported } = createAdapterWithSentry();
        await adapter.create_state('AABBCCDDEEFF.liveseg', 'liveseg', -1);
        await adapter.create_state('AABBCCDDEEFF.seg.0', '0', { id: 0 });
        await adapter.create_state('AABBCCDDEEFF.seg.0.c3', 'c3', 16);
        expect(reported).to.deep.equal([]);
        expect(adapter.logs.error).to.deep.equal([]);
        expect(adapter.logs.debug.filter(msg => msg.includes('attribute definition missing'))).to.deep.equal([]);
    });

    it('does not report an attribute the adapter does not know, only logs it at debug level', async () => {
        const { adapter, reported } = createAdapterWithSentry();
        await adapter.create_state('AABBCCDDEEFF.brandNew', 'brandNew', 1);
        expect(reported).to.deep.equal([]);
        expect(adapter.logs.error).to.deep.equal([]);
        expect(adapter.logs.debug.filter(msg => msg.includes('attribute definition missing'))).to.have.length(1);
    });
});
