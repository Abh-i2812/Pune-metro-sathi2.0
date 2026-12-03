import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MapPin, Phone, Search } from 'lucide-react';
import type { ContactsFile, Lang, StationsFile } from '../types/metro';
import type { Translations } from '../i18n/translations';
import { formatVerifiedOrStaff, searchStations } from '../utils/routeEngine';

interface HelpAndDirectoryViewProps {
  contactsData: ContactsFile;
  stationsData: StationsFile;
  lang: Lang;
  t: Translations;
  initialSubTab?: 'ticket' | 'directory';
  defaultStationId?: string | null;
  onSelectAsStart: (stationId: string) => void;
}

export const HelpAndDirectoryView: React.FC<HelpAndDirectoryViewProps> = ({
  contactsData,
  stationsData,
  lang,
  t,
  initialSubTab = 'ticket',
  defaultStationId,
  onSelectAsStart,
}) => {
  const [subTab, setSubTab] = useState<'ticket' | 'directory'>(initialSubTab);
  const [selectedIssueId, setSelectedIssueId] = useState<string>(contactsData.issues[0]?.id ?? 'gate_closed');
  const [stationId, setStationId] = useState<string>(defaultStationId || 'civil-court');
  const [txId, setTxId] = useState('');
  const [copied, setCopied] = useState(false);
  const [dirQuery, setDirQuery] = useState('');

  useEffect(() => {
    if (defaultStationId) {
      setStationId(defaultStationId);
    }
  }, [defaultStationId]);

  const selectedIssue = useMemo(
    () => contactsData.issues.find((i) => i.id === selectedIssueId) ?? contactsData.issues[0],
    [contactsData.issues, selectedIssueId]
  );

  const selectedStation = useMemo(
    () => stationsData.stations.find((s) => s.id === stationId) ?? stationsData.stations[0],
    [stationsData.stations, stationId]
  );

  const filledMessage = useMemo(() => {
    if (!selectedIssue) return '';
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return selectedIssue.messageTemplate[lang]
      .replace('{station}', selectedStation?.name[lang] ?? 'Pune Metro')
      .replace('{time}', nowTime)
      .replace('{txId}', txId.trim() || 'N/A');
  }, [selectedIssue, selectedStation, lang, txId]);

  const filteredDirectory = useMemo(
    () => searchStations(stationsData.stations, dirQuery),
    [stationsData.stations, dirQuery]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(filledMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.ticketHelpTitle}</h1>
        <div className="flex gap-1 p-1 bg-slate-200 rounded-xl" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'ticket'}
            onClick={() => setSubTab('ticket')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
              subTab === 'ticket' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700'
            }`}
          >
            {t.ticketHelpTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'directory'}
            onClick={() => setSubTab('directory')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
              subTab === 'directory' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700'
            }`}
          >
            {t.stationInfoTab}
          </button>
        </div>
      </div>

      {subTab === 'ticket' && selectedIssue && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Issue Picker */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">{t.selectIssueLabel}</h2>
            <div className="grid grid-cols-1 gap-2.5">
              {contactsData.issues.map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => setSelectedIssueId(issue.id)}
                  className={`min-h-[52px] px-4 py-3 rounded-xl border text-left text-base font-bold transition-colors ${
                    selectedIssue.id === issue.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {issue.title[lang]}
                </button>
              ))}
            </div>

            <div className="pt-2 space-y-3 border-t border-slate-100">
              <label className="block text-sm font-semibold text-slate-700">
                {t.startingFromLabel}
                <select
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
                  className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-base text-slate-900"
                >
                  {stationsData.stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name[lang]}
                    </option>
                  ))}
                </select>
              </label>

              <input
                type="text"
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
                placeholder={t.txIdPlaceholder}
                aria-label={t.txIdPlaceholder}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 text-base text-slate-900"
              />
            </div>
          </div>

          {/* Steps, Contacts & Message */}
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  {t.verifiedBadge}: {contactsData.verifiedDate}
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  {selectedIssue.title[lang]}
                </h2>
              </div>

              <ol className="list-decimal pl-5 space-y-2 text-base text-slate-800">
                {selectedIssue.steps[lang].map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-sm font-bold text-slate-900">{t.whereToGoLabel}</div>
                <p className="text-base text-slate-700 mt-0.5">{selectedIssue.whereToGo[lang]}</p>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-bold text-slate-900">{t.contactsLabel}</div>
                {contactsData.contacts.map((c, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{c.name[lang]}</div>
                      <div className="text-sm text-slate-600">
                        {c.detail ? c.detail[lang] : `${c.value}${c.verify ? ' [verify]' : ''}`}
                      </div>
                    </div>
                    {c.tel && (
                      <a
                        href={`tel:${c.tel}`}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold inline-flex items-center gap-2 shrink-0"
                      >
                        <Phone className="w-4 h-4" />
                        {c.value}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <p className="text-base text-slate-900 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                {filledMessage}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[48px] w-full rounded-xl bg-slate-900 text-white font-bold inline-flex items-center justify-center gap-2 hover:bg-slate-800"
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                {copied ? t.copiedMsg : t.copyMessageBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'directory' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={dirQuery}
              onChange={(e) => setDirQuery(e.target.value)}
              placeholder={t.searchStationPlaceholder}
              aria-label={t.searchStationPlaceholder}
              className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl border border-slate-300 bg-white text-base text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDirectory.map((s) => (
              <div key={s.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">
                      {s.lines.join(' · ')} · {t.verifiedBadge}: {s.verified.date}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">{s.name[lang]}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectAsStart(s.id)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <MapPin className="w-4 h-4" />
                    {t.setAsStart}
                  </button>
                </div>

                <div className="text-sm space-y-1 text-slate-700 pt-1 border-t border-slate-100">
                  <div>
                    <span className="font-semibold text-slate-900">{t.stationAddress}: </span>
                    {formatVerifiedOrStaff(s.address, lang).text}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">{t.helpPoints}: </span>
                    {formatVerifiedOrStaff(s.helpPoints?.[0], lang).text}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">{t.liftsInfo}: </span>
                    {formatVerifiedOrStaff(s.lifts?.[0], lang).text}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
