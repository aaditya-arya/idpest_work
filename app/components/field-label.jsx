'use client';
import React from 'react';
import {UserRound, Phone, Mail, MapPin, Building2, CalendarDays, IndianRupee, ClipboardList, Package, Users, ShieldCheck, BadgePercent, MessageSquare, Radio, Flag, FileText} from 'lucide-react';

export function FieldIcon({label = '', size = 18, className = ''}) {
  const text = String(label).toLowerCase();
  const Icon = /phone|mobile/.test(text) ? Phone
    : /email/.test(text) ? Mail
    : /address|location|branch|locality|city|state|pincode/.test(text) ? MapPin
    : /discount/.test(text) ? BadgePercent
    : /source/.test(text) ? Radio
    : /role|permission/.test(text) ? ShieldCheck
    : /team|department|supervisor/.test(text) ? Users
    : /customer|company|supplier/.test(text) ? Building2
    : /owner|assigned|captured|coordinator|contact|person|name|executive|manager|gender|salutation/.test(text) ? UserRound
    : /date|follow|visit|expiry|valid|time|completed|created|raised|received|attendance/.test(text) ? CalendarDays
    : /amount|value|payment|outstanding|pipeline|price/.test(text) ? IndianRupee
    : /container|quantity|stock|available|minimum|equipment|order/.test(text) ? Package
    : /reason|note|message|ask/.test(text) ? MessageSquare
    : /service|scope|requirement|work|next step/.test(text) ? ClipboardList
    : /status|stage|interest|lead type/.test(text) ? Flag : FileText;
  return <Icon size={size} className={className} aria-hidden="true" strokeWidth={1.65}/>;
}

export default function FieldLabel({label, children}) {
  return <span className="field-label"><FieldIcon label={label}/><span>{children || label}</span></span>;
}
