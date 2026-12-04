// Tiny bestiary for tests only; the real data lives in data/bestiary/
export const bestiaryFixture = {
  id: 'fixture-bestiary',
  systems: ['dnd5e-2014'],
  attribution: {
    source: 'Fixture SRD',
    license: 'CC-BY-4.0',
    text: { en: 'Test data, not a real source.', es: 'Datos de prueba, no una fuente real.' },
  },
  creatures: [
    { id: 'wolf', name: { en: 'Wolf', es: 'Lobo' }, cr: '1/4', type: 'beast' },
    { id: 'skeleton', name: { en: 'Skeleton', es: 'Esqueleto' }, cr: '1/4', type: 'undead' },
    { id: 'ogre', name: { en: 'Ogre', es: 'Ogro' }, cr: '2', type: 'giant' },
  ],
}
