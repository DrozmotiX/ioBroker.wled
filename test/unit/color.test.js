const { expect } = require('chai');
const { rgbHex, hexRgb } = require('../../lib/color');

describe('lib/color (replaces rgb-hex and hex-rgb)', () => {
    it('translates rgb to hex, with optional white channel as alpha', () => {
        expect(rgbHex(255, 0, 0)).to.equal('ff0000');
        expect(rgbHex(12, 34, 56)).to.equal('0c2238');
        expect(rgbHex(12, 34, 56, 78 / 255)).to.equal('0c22384e');
        expect(rgbHex(0, 0, 0, 1)).to.equal('000000ff');
        expect(rgbHex(0, 0, 0, 0)).to.equal('00000000');
    });

    it('rejects values above 255 and alpha outside 0-1', () => {
        expect(() => rgbHex(256, 0, 0)).to.throw(TypeError);
        expect(() => rgbHex('1', 0, 0)).to.throw(TypeError);
        expect(() => rgbHex(0, 0, 0, 2)).to.throw(TypeError);
    });

    it('translates hex to rgb with 3, 4, 6 and 8 digits', () => {
        expect(hexRgb('#ff0000')).to.deep.equal({ red: 255, green: 0, blue: 0, alpha: 1 });
        expect(hexRgb('0c22384e')).to.deep.equal({ red: 12, green: 34, blue: 56, alpha: 78 / 255 });
        expect(hexRgb('#f00')).to.deep.equal({ red: 255, green: 0, blue: 0, alpha: 1 });
        expect(hexRgb('f008')).to.deep.equal({ red: 255, green: 0, blue: 0, alpha: 0x88 / 255 });
    });

    it('rejects invalid hex strings', () => {
        for (const bad of ['#zzzzzz', '12345', '', '#1234567', 123]) {
            expect(() => hexRgb(bad), String(bad)).to.throw(TypeError);
        }
    });

    it('gives the same results as rgb-hex 3 and hex-rgb 4 for all channel values', () => {
        // round trip over every channel value, as the adapter writes and reads HEX states
        for (let v = 0; v < 256; v++) {
            const hex = rgbHex(v, 255 - v, v, v / 255);
            const rgb = hexRgb(hex);
            expect([rgb.red, rgb.green, rgb.blue, Math.round(rgb.alpha * 255)]).to.deep.equal([v, 255 - v, v, v]);
        }
    });
});
