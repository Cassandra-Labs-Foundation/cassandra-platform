// The staff seats a person signs in to, and what each may do from the console.
//
// No secrets here: the browser reads this file too, to decide which controls to
// draw. Drawing a control is never the permission. Every staff write goes
// through a server route that checks the seat again (lib/staff.js), and then
// through the core with the person's own token, where the actor type decides
// (x-actors in core/core-api.yaml). A seat here cannot widen what the core
// allows: a bank seat's token is cu_admin, and the core refuses a cu_admin
// recommendation however the console is changed.
//
// Seats follow the scenarios' cast (core/verifier/scenarios/support.ts):
// TFE's analyst and compliance staff are the core's pynthia_ops actor; the
// bank's reviewer and BSA officer are cu_admin.

export const SEATS = {
  tfe_analyst: {
    label: 'TFE analyst',
    org: 'TFE',
    actor: 'pynthia_ops',
    roles: [],
    can: ['opening.recommend', 'opening.review', 'savings.recommend', 'wire.recommend', 'support.refer'],
  },
  tfe_compliance: {
    label: 'TFE compliance',
    org: 'TFE',
    actor: 'pynthia_ops',
    roles: ['bsa_investigator'],
    can: ['wire.recommend', 'exam.read', 'exam.review'],
  },
  bank_reviewer: {
    label: 'Bank reviewer',
    org: 'Bank',
    actor: 'cu_admin',
    roles: [],
    can: ['opening.approve', 'opening.review', 'identity.release', 'savings.follow_up', 'wire.decide', 'sweep.approve', 'sweep.run', 'payment.approve'],
  },
  bank_bsa: {
    label: 'Bank BSA officer',
    org: 'Bank',
    actor: 'cu_admin',
    roles: ['bsa_officer'],
    // The core reserves sign-off of a senior EDD file (PEP, correspondent,
    // layered ownership) for the bsa_officer role.
    can: ['opening.approve', 'opening.review', 'identity.release', 'savings.follow_up', 'wire.decide', 'edd.approve', 'exam.read', 'exam.file', 'exam.download'],
  },
};

export function seatCan(seat, action) {
  return Boolean(SEATS[seat]?.can.includes(action));
}
