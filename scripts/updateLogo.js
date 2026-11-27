// updateLogo.js - stores logo image as base64 in Societe.logo
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const logoPath = path.resolve(__dirname, '../public/images/ryta-logo.jpg');
    // If logo file does not exist, copy uploaded file
    if (!fs.existsSync(logoPath)) {
      const src = path.resolve('C:/Users/HP/.gemini/antigravity/brain/7dfd7bf0-55cb-47be-9c31-f9a7b0e977eb/.user_uploaded/media_1795800428450_a4aea937.jpg');
      if (fs.existsSync(src)) {
        // Ensure destination directory exists
        const destDir = path.dirname(logoPath);
        if (!fs.existsSync(destDir)) {
          fs.mkdirSync(destDir, { recursive: true });
        }
        fs.copyFileSync(src, logoPath);
        console.log('Copied uploaded logo to public folder');
      } else {
        console.error('Uploaded logo not found at', src);
        process.exit(1);
      }
    }
    const img = fs.readFileSync(logoPath);
    const base64 = 'data:image/jpeg;base64,' + img.toString('base64');
    const soc = await prisma.societe.findFirst();
    if (soc) {
      await prisma.societe.update({ where: { id: soc.id }, data: { logo: base64 } });
      console.log('Updated existing Societe logo');
    } else {
      await prisma.societe.create({ data: { raisonSociale: 'RYTA Collection', logo: base64 } });
      console.log('Created Societe with logo');
    }
  } catch (e) {
    console.error('Error updating logo:', e);
  } finally {
    await prisma.$disconnect();
  }
})();