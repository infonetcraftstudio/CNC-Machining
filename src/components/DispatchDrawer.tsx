import { useMemo, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, FileUp, Wrench, X } from 'lucide-react';
import { CMM_MATERIAL_BLOCKS, XRAY_HOTSPOTS } from '../data/cncData';

export type DrawerTab = 'quote' | 'repair';

interface DispatchDrawerProps {
  open: boolean;
  initialTab: DrawerTab;
  preselectedMaterialId?: string;
  preselectedHotspotId?: string;
  onClose: () => void;
}

export function DispatchDrawer({
  open,
  initialTab,
  preselectedMaterialId,
  preselectedHotspotId,
  onClose,
}: DispatchDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [cadFileName, setCadFileName] = useState<string | null>(null);
  const [cadFileSize, setCadFileSize] = useState<string>('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [materialId, setMaterialId] = useState(preselectedMaterialId ?? 'mat-ti');
  const [finish, setFinish] = useState('As-Machined (0.4 µm Ra)');
  const [quantity, setQuantity] = useState(25);
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quoteSubmitted, setQuoteSubmitted] = useState<string | null>(null);

  const [faultId, setFaultId] = useState(preselectedHotspotId ?? 'hotspot-spindle');
  const [machineBrand, setMachineBrand] = useState('');
  const [emergency247, setEmergency247] = useState(true);
  const [repairContact, setRepairContact] = useState('');
  const [repairSubmitted, setRepairSubmitted] = useState<string | null>(null);

  const estPrice = useMemo(() => {
    const base =
      materialId === 'mat-inconel'
        ? 295
        : materialId === 'mat-ti'
          ? 215
          : materialId === 'mat-316'
            ? 145
            : materialId === 'mat-7075'
              ? 105
              : 92;
    const discount = quantity >= 200 ? 0.62 : quantity >= 50 ? 0.78 : quantity >= 15 ? 0.88 : 1.0;
    const finishAdd = finish.includes('Anodize') || finish.includes('Passiv') ? 16 : 0;
    return Math.round(base * discount + finishAdd);
  }, [materialId, quantity, finish]);

  if (!open) return null;

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setCadFileName(file.name);
    setCadFileSize(`${Math.max(12, Math.round(file.size / 1024))} KB`);
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const onFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0]);
  };

  const submitQuote = (e: FormEvent) => {
    e.preventDefault();
    setQuoteSubmitted(`QTE-${Math.floor(10000 + Math.random() * 89999)}`);
  };

  const submitRepair = (e: FormEvent) => {
    e.preventDefault();
    setRepairSubmitted(`SVC-${Math.floor(10000 + Math.random() * 89999)}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-[#1E293B] bg-[#0B0F16] text-[#F1F5F9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1E293B] px-6 py-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#00F0FF]">
              Vanguard Dispatch Terminal
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-white">
              CAD Quote &amp; Field Service
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded border border-[#2A3445] text-[#94A3B8] hover:border-[#FF5500] hover:text-white"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 border-b border-[#1E293B] bg-[#07090C] p-1.5">
          <button
            type="button"
            onClick={() => setTab('quote')}
            className={`flex items-center justify-center gap-2 rounded py-2 text-xs font-semibold transition ${
              tab === 'quote'
                ? 'bg-[#FF5500] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" />
            CNC Machining Quote
          </button>
          <button
            type="button"
            onClick={() => setTab('repair')}
            className={`flex items-center justify-center gap-2 rounded py-2 text-xs font-semibold transition ${
              tab === 'repair'
                ? 'bg-[#00F0FF] text-[#07090C]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Machine Tool Repair
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'quote' ? (
            quoteSubmitted ? (
              <div className="rounded-lg border border-[#00F0FF]/40 bg-[#0F1724] p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#00F0FF]" />
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#00F0FF]">
                      RFQ PACKET LOGGED // {quoteSubmitted}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-bold text-white">
                      Estimated ${estPrice} / unit ({quantity} pcs)
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                      Configured for {CMM_MATERIAL_BLOCKS.find((m) => m.id === materialId)?.name} ·{' '}
                      {finish}
                      {cadFileName ? ` · CAD: ${cadFileName}` : ''}.
                    </p>
                    <button
                      type="button"
                      onClick={() => setQuoteSubmitted(null)}
                      className="mt-4 rounded bg-[#FF5500] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Configure Another CAD Part
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={submitQuote} className="space-y-5">
                {/* CAD File Dropzone */}
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={onDrop}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-5 text-center transition ${
                    isDraggingFile
                      ? 'border-[#00F0FF] bg-[#00F0FF]/10'
                      : 'border-[#334155] bg-[#11161F] hover:border-[#00F0FF]/70'
                  }`}
                >
                  <FileUp className="h-6 w-6 text-[#00F0FF]" />
                  <span className="mt-2 text-xs font-semibold text-white">
                    {cadFileName ? cadFileName : 'Drop .STEP, .IGES, or .STL file here'}
                  </span>
                  <span className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    {cadFileName
                      ? `Loaded (${cadFileSize}) · Click to replace`
                      : 'Click to browse local CAD model'}
                  </span>
                  <input
                    type="file"
                    accept=".step,.stp,.iges,.igs,.stl"
                    onChange={onFileInput}
                    className="hidden"
                  />
                </label>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1]">
                    Certified Billet Alloy
                  </label>
                  <select
                    value={materialId}
                    onChange={(e) => setMaterialId(e.target.value)}
                    className="mt-1.5 w-full rounded border border-[#2A3445] bg-[#11161F] px-3 py-2 text-sm text-white focus:border-[#00F0FF] focus:outline-none"
                  >
                    {CMM_MATERIAL_BLOCKS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.tolerance})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1]">
                    Surface Finish Spec
                  </label>
                  <select
                    value={finish}
                    onChange={(e) => setFinish(e.target.value)}
                    className="mt-1.5 w-full rounded border border-[#2A3445] bg-[#11161F] px-3 py-2 text-sm text-white focus:border-[#00F0FF] focus:outline-none"
                  >
                    <option>As-Machined (0.4 µm Ra)</option>
                    <option>Bead Blast + Type III Hard Anodize</option>
                    <option>ASTM A967 Passivation / Electropolish</option>
                    <option>Mirror Wire-EDM Skim (0.15 µm Ra)</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#CBD5E1]">Batch Quantity</span>
                    <span className="font-mono font-bold tabular-nums text-[#00F0FF]">
                      {quantity} pcs
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={500}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-2 w-full accent-[#FF5500]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1]">
                    Engineering Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={quoteEmail}
                    onChange={(e) => setQuoteEmail(e.target.value)}
                    placeholder="engineering@company.com"
                    className="mt-1.5 w-full rounded border border-[#2A3445] bg-[#11161F] px-3 py-2 text-sm text-white focus:border-[#00F0FF] focus:outline-none"
                  />
                </div>

                <div className="rounded-lg border border-[#1E293B] bg-[#07090C] p-4">
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Estimated Unit Bracket</span>
                    <span className="font-mono text-lg font-bold tabular-nums text-white">
                      ${estPrice} / pc
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded bg-[#FF5500] py-2.5 text-sm font-semibold text-white transition hover:bg-[#E04B00]"
                >
                  Generate Machining Quote Packet
                </button>
              </form>
            )
          ) : repairSubmitted ? (
            <div className="rounded-lg border border-[#FF5500]/40 bg-[#0F1724] p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#FF5500]" />
                <div>
                  <p className="font-mono text-xs font-semibold text-[#FF5500]">
                    SERVICE DISPATCH LOGGED // {repairSubmitted}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-white">
                    {emergency247 ? '24/7 Priority Field Dispatch' : 'Scheduled PM Calibration'}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                    Subsystem:{' '}
                    {XRAY_HOTSPOTS.find((h) => h.id === faultId)?.repairAction} · Machine:{' '}
                    {machineBrand || '5-Axis CNC Center'}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRepairSubmitted(null)}
                    className="mt-4 rounded bg-[#00F0FF] px-3.5 py-2 text-xs font-semibold text-[#07090C]"
                  >
                    Log Another Diagnostic Ticket
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={submitRepair} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Machine Fault / Sub-Assembly
                </label>
                <div className="mt-2 grid gap-2">
                  {XRAY_HOTSPOTS.map((hs) => {
                    const active = faultId === hs.id;
                    return (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={() => setFaultId(hs.id)}
                        className={`flex items-center justify-between rounded border px-3 py-2.5 text-left text-xs transition ${
                          active
                            ? 'border-[#00F0FF] bg-[#00F0FF]/12 text-white'
                            : 'border-[#2A3445] bg-[#11161F] text-[#CBD5E1] hover:border-[#475569]'
                        }`}
                      >
                        <div>
                          <div className="font-semibold">{hs.repairAction}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                            {hs.severity}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-[#00F0FF]">{hs.code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Machine Brand &amp; Controller Model
                </label>
                <input
                  type="text"
                  required
                  value={machineBrand}
                  onChange={(e) => setMachineBrand(e.target.value)}
                  placeholder="e.g., DMG MORI DMU 50 / Fanuc 31i-B5"
                  className="mt-1.5 w-full rounded border border-[#2A3445] bg-[#11161F] px-3 py-2 text-sm text-white focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#2A3445] bg-[#11161F] p-3.5">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle
                    className={`h-4 w-4 ${emergency247 ? 'text-[#FF5500]' : 'text-[#64748B]'}`}
                  />
                  <div>
                    <div className="text-xs font-semibold text-white">Emergency 24/7 Dispatch</div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Same-shift spindle &amp; servo field engineer
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEmergency247((v) => !v)}
                  className={`rounded px-2.5 py-1 font-mono text-xs font-semibold transition ${
                    emergency247
                      ? 'bg-[#FF5500] text-white'
                      : 'bg-[#1E293B] text-[#94A3B8]'
                  }`}
                >
                  {emergency247 ? 'ACTIVE' : 'STANDARD'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Plant Engineer Email or Phone
                </label>
                <input
                  type="text"
                  required
                  value={repairContact}
                  onChange={(e) => setRepairContact(e.target.value)}
                  placeholder="maintenance@plant.com"
                  className="mt-1.5 w-full rounded border border-[#2A3445] bg-[#11161F] px-3 py-2 text-sm text-white focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded bg-[#00F0FF] py-2.5 text-sm font-semibold text-[#07090C] transition hover:bg-[#38BDF8]"
              >
                Dispatch Certified Field Engineer
              </button>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
