'use strict';

/**
 * Colour conversion between RGB numbers and HEX strings.
 * Replaces the packages rgb-hex 3 and hex-rgb 4, whose newer versions are ESM only.
 */

const VALID_HEX = /^#?([a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i;

/**
 * Translate RGB values into a HEX string without leading #
 *
 * @param {number} red 0-255
 * @param {number} green 0-255
 * @param {number} blue 0-255
 * @param {number} [alpha] optional fraction 0-1, appended as two more digits
 * @returns {string} 6 or 8 hex digits
 */
function rgbHex(red, green, blue, alpha) {
    if (
        typeof red !== 'number' ||
        typeof green !== 'number' ||
        typeof blue !== 'number' ||
        red > 255 ||
        green > 255 ||
        blue > 255
    ) {
        throw new TypeError('Expected three numbers below 256');
    }
    let suffix = '';
    if (alpha !== undefined) {
        const a = parseFloat(String(alpha));
        if (!(a >= 0 && a <= 1)) {
            throw new TypeError(`Expected alpha value (${alpha}) as a fraction`);
        }
        suffix = (Math.round(255 * a) | (1 << 8)).toString(16).slice(1);
    }
    return (blue | (green << 8) | (red << 16) | (1 << 24)).toString(16).slice(1) + suffix;
}

/**
 * Translate a HEX string (3, 4, 6 or 8 digits, with or without #) into RGB values
 *
 * @param {string} hex HEX colour
 * @returns {{red: number, green: number, blue: number, alpha: number}} alpha is a fraction 0-1, 1 without alpha digits
 */
function hexRgb(hex) {
    if (typeof hex !== 'string' || !VALID_HEX.test(hex)) {
        throw new TypeError('Expected a valid hex string');
    }
    let digits = hex.replace(/^#/, '');
    let alpha = 1;
    if (digits.length === 8) {
        alpha = parseInt(digits.slice(6, 8), 16) / 255;
        digits = digits.slice(0, 6);
    } else if (digits.length === 4) {
        alpha = parseInt(digits[3].repeat(2), 16) / 255;
        digits = digits.slice(0, 3);
    }
    if (digits.length === 3) {
        digits = digits[0] + digits[0] + digits[1] + digits[1] + digits[2] + digits[2];
    }
    const number = parseInt(digits, 16);
    return { red: number >> 16, green: (number >> 8) & 255, blue: number & 255, alpha };
}

module.exports = { rgbHex, hexRgb };
