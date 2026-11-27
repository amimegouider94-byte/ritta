// checkLogo.js - prints first 100 chars of Societe.logo
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const soc = await prisma.societe.findFirst();
    if (soc && soc.logo) {
      console.log('Logo length:', soc.logo.length);
      console.log('Logo preview:', soc.logo.slice(0, 100) + '...');
    } else {
      console.log('No logo found in Societe');
    }
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await prisma.$disconnect();
  }
})();