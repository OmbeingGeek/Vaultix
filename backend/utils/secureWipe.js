const fs = require('fs');

/**
 * secureWipeFile — overwrites a local file's contents with zeros, flushes to
 * disk with fsync, and then unlinks the directory entry.
 *
 * Storage & SSD Caveats:
 * - Database layer (MongoDB / WiredTiger): MongoDB uses MVCC, write-ahead
 *   journaling, and internal page/block reuse. Calling `deleteOne()` removes
 *   the logical document, not necessarily old copies in journal files, WiredTiger
 *   checkpoints, or uncompacted B-tree pages.
 * - Hardware layer (SSDs / NVMe): Flash Translation Layers (FTL) perform
 *   out-of-place writes and wear-leveling. Overwriting a file's logical blocks
 *   with zeros may write to new physical NAND pages while leaving stale copies
 *   in retired/over-provisioned blocks until TRIM/garbage collection runs.
 * - Consequently, client-side AES-GCM encryption before persistence is the
 *   primary defense so any residual blocks only ever contain ciphertext.
 *
 * @param {string} filePath
 */
async function secureWipeFile(filePath) {
    const stat = await fs.promises.stat(filePath);
    const size = stat.size;

    const handle = await fs.promises.open(filePath, 'r+');
    try {
        if (size > 0) {
            const CHUNK_SIZE = 64 * 1024;
            const zeros = Buffer.alloc(Math.min(size, CHUNK_SIZE), 0);
            let offset = 0;

            while (offset < size) {
                const toWrite = Math.min(zeros.length, size - offset);
                await handle.write(zeros, 0, toWrite, offset);
                offset += toWrite;
            }
            // Flush overwritten zero-blocks to the OS/storage controller
            await handle.sync();
        }
    } finally {
        await handle.close();
    }

    await fs.promises.unlink(filePath);
}

module.exports = { secureWipeFile };
