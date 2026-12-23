const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { BadRequestError } = require('../utils/errors');
const { sendSuccess } = require('../utils/response');

const ASSET_DIRECTORY = path.resolve(__dirname, '../../storage/certificate-templates');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function getImageExtension(contentType, data) {
  if (
    contentType === 'image/png' &&
    data.length >= PNG_SIGNATURE.length &&
    data.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  ) return 'png';

  if (
    contentType === 'image/jpeg' &&
    data.length >= 4 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff &&
    data[data.length - 2] === 0xff &&
    data[data.length - 1] === 0xd9
  ) return 'jpg';

  throw new BadRequestError('Upload a valid PNG or JPEG certificate background.');
}

async function uploadTemplateAsset(req, res, next) {
  try {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new BadRequestError('Certificate background image is required.');
    }

    const contentType = (req.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const extension = getImageExtension(contentType, req.body);
    const digest = crypto.createHash('sha256').update(req.body).digest('hex');
    const fileName = `${digest}.${extension}`;
    const destination = path.join(ASSET_DIRECTORY, fileName);

    await fs.mkdir(ASSET_DIRECTORY, { recursive: true });
    try {
      await fs.writeFile(destination, req.body, { flag: 'wx' });
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }

    return sendSuccess(res, 201, 'Certificate background uploaded.', {
      assetPath: `/api/v1/template-assets/${fileName}`,
      sha256: digest,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  uploadTemplateAsset,
};
