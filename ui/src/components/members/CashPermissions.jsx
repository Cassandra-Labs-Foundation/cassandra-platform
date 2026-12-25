// Who may see this business's cash, for signed-in staff: each permission its
// administrator gave, when it was removed, and every time the viewer looked
// (core: GET /entities/{id}/cash-permissions). Staff only read it here. The
// core lets only the business's own administrator give or remove one.
import React from 'react';
import { Field, Panel, Pill } from '../ui/Console';
import { When } from '../wires/ClientWireRecord';
import { shortRef } from '../../lib/attention';

/** The administrator typed the firm as a reference, such as oak_ventures. */
const firm = (party) => String(party).split(/[_-]+/).filter(Boolean)
  .map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');

function Stamp({ name, id, at }) {
  return (
    <span>
      <span className="font-medium">{name || shortRef(id)}</span>
      <span className="block text-ink-muted"><When at={at} /></span>
    </span>
  );
}

function Permission({ row }) {
  const live = row.status === 'active';
  const viewer = row.names.viewer || shortRef(row.viewer_id);
  return (
    <article data-connection-id={row.id} aria-label={`Cash view for ${viewer}`} className="space-y-4 px-5 py-4 text-sm [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{viewer} at {firm(row.party_id)}</h3>
        <Pill tone={live ? 'good' : 'muted'}>{live ? 'Active' : 'Revoked'}</Pill>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <Field label="Allowed to see" value="Cash view only: balance, monthly spend and runway" />
        <Field label="Granted by" value={<Stamp name={row.names.granter} id={row.granted_by} at={row.granted_at} />} />
        {!live && <Field label="Revoked by" value={<Stamp name={row.names.revoker} id={row.revoked_by} at={row.revoked_at} />} />}
      </dl>
      <div>
        <h4 className="text-xs font-medium text-ink-muted">
          Times opened: {row.view_count}{row.view_count > row.views.length && `, latest ${row.views.length} shown`}
        </h4>
        {row.views.length > 0 && (
          <ul className="mt-1 max-h-60 space-y-1 overflow-y-auto" tabIndex={0} aria-label={`Times ${viewer} opened the cash view`}>
            {row.views.map((view) => (
              <li key={view.id}>{viewer} viewed · <When at={view.viewed_at} /></li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export function CashPermissionsPanel({ rows }) {
  if (rows === undefined || rows?.length === 0) return null;
  return (
    <Panel title="Cash view permissions">
      {rows === null ? (
        <p role="alert" className="px-5 py-4 text-sm text-rose-700">Could not read who may see this business’s cash. Reload to try again.</p>
      ) : (
        <div className="divide-y divide-line">{rows.map((row) => <Permission key={row.id} row={row} />)}</div>
      )}
      <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">
        The firm is as the business’s administrator named it, not confirmed by the bank. Only an administrator of the business can give or revoke a permission.
      </p>
    </Panel>
  );
}
