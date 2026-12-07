import { I18nContext } from '../shared/lib/i18n';
import { useReceiptApp } from './hooks/useReceiptApp';
import { ScrollTopButton } from './components/ScrollTopButton';
import { PolicyModal } from './components/PolicyModal';
import { TourOverlay } from './components/TourOverlay';
import { SessionsModal } from './components/SessionsModal';
import { SiteFooter } from './components/SiteFooter';
import { LoadedReceiptsSection } from './components/LoadedReceiptsSection';
import { HeroHeader } from './components/HeroHeader';
import { ResultsSection } from './components/ResultsSection';
import { PaymentsSection } from './components/PaymentsSection';
import { ItemsSection } from './components/ItemsSection';
import { SetupSection } from './components/SetupSection';
import { FaqSection } from './components/FaqSection';
import { CookieConsentBanner } from './components/CookieConsentBanner';

export function App() {
  const app = useReceiptApp();
  const {
    lang,
    t,
    theme,
    setTheme,
    changeLang,
    participants,
    items,
    payments,
    receiptGroups,
    activeReceiptId,
    setActiveReceiptId,
    collapsedGroups,
    importModalOpen,
    setImportModalOpen,
    editingGroupId,
    editingGroupTitle,
    setEditingGroupTitle,
    setEditingGroupId,
    tourStep,
    setTourStep,
    policyModal,
    setPolicyModal,
    deferredPrompt,
    storageV2,
    sessionModalOpen,
    setSessionModalOpen,
    newSessionName,
    setNewSessionName,
    newTemplateName,
    setNewTemplateName,
    showScrollTop,
    canUndo,
    canRedo,
    undo,
    redo,
    copyNotice,
    newParticipant,
    setNewParticipant,
    itemName,
    setItemName,
    itemPrice,
    setItemPrice,
    itemQty,
    setItemQty,
    ofdText,
    setOfdText,
    qrText,
    setQrText,
    importNotice,
    preview,
    setPreview,
    fileRef,
    totalCents,
    paymentsTotal,
    receipt,
    settlement,
    addParticipant,
    removeParticipant,
    addItem,
    removeItem,
    updateItem,
    toggleConsumer,
    toggleShared,
    splitReceiptAll,
    removeReceiptGroup,
    startEditGroupTitle,
    saveGroupTitle,
    toggleGroupCollapse,
    toggleReceiptParticipant,
    getReceiptTotal,
    setReceiptSinglePayer,
    upsertReceiptPayment,
    applyPreview,
    handleImportHtml,
    handleFiles,
    handleQrPayloadImport,
    handleQrApiResolve,
    copySummary,
    shareLink,
    shareToSocial,
    downloadPdfReport,
    handleSaveSession,
    handleLoadSession,
    handleDeleteSession,
    handleRenameSession,
    handleInstallApp,
    handleSaveTemplate,
    handleApplyTemplate,
    handleDeleteTemplate,
    resetAll,
    setStorageV2State,
    loadStorageV2,
  } = app;

  return (
    <I18nContext.Provider value={{ lang, t }}>
      <div className="page">
        <a className="skip-link" href="#main-content">
          {t('skipToContent')}
        </a>
        <HeroHeader
          lang={lang}
          theme={theme}
          canInstall={!!deferredPrompt}
          canUndo={canUndo}
          canRedo={canRedo}
          onInstall={handleInstallApp}
          onChangeLang={changeLang}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          onTour={() => setTourStep(0)}
          onUndo={undo}
          onRedo={redo}
          onSessions={() => {
            setStorageV2State(loadStorageV2());
            setSessionModalOpen(true);
          }}
          onReset={resetAll}
        />

        <main className="grid" id="main-content" tabIndex={-1}>
          <SetupSection
            participants={participants}
            newParticipant={newParticipant}
            setNewParticipant={setNewParticipant}
            onAddParticipant={addParticipant}
            onRemoveParticipant={removeParticipant}
            importModalOpen={importModalOpen}
            setImportModalOpen={setImportModalOpen}
            fileRef={fileRef}
            onFiles={handleFiles}
            qrText={qrText}
            setQrText={setQrText}
            ofdText={ofdText}
            setOfdText={setOfdText}
            onQrPayloadImport={handleQrPayloadImport}
            onImportHtml={handleImportHtml}
            onQrApiResolve={handleQrApiResolve}
            importNotice={importNotice}
            preview={preview}
            onApplyPreview={applyPreview}
            setPreview={setPreview}
          />
          <ItemsSection
            receiptGroups={receiptGroups}
            items={items}
            participants={participants}
            activeReceiptId={activeReceiptId}
            setActiveReceiptId={setActiveReceiptId}
            collapsedGroups={collapsedGroups}
            editingGroupId={editingGroupId}
            editingGroupTitle={editingGroupTitle}
            setEditingGroupTitle={setEditingGroupTitle}
            setEditingGroupId={setEditingGroupId}
            onStartEditGroupTitle={startEditGroupTitle}
            onSaveGroupTitle={saveGroupTitle}
            onToggleGroupCollapse={toggleGroupCollapse}
            onSplitReceiptAll={splitReceiptAll}
            onRemoveReceiptGroup={removeReceiptGroup}
            onToggleReceiptParticipant={toggleReceiptParticipant}
            onAddItem={addItem}
            onRemoveItem={removeItem}
            onUpdateItem={updateItem}
            onToggleConsumer={toggleConsumer}
            onToggleShared={toggleShared}
            itemName={itemName}
            setItemName={setItemName}
            itemQty={itemQty}
            setItemQty={setItemQty}
            itemPrice={itemPrice}
            setItemPrice={setItemPrice}
          />
          <PaymentsSection
            receiptGroups={receiptGroups}
            payments={payments}
            participants={participants}
            totalCents={totalCents}
            paymentsTotal={paymentsTotal}
            getReceiptTotal={getReceiptTotal}
            onSetSinglePayer={setReceiptSinglePayer}
            onUpsertPayment={upsertReceiptPayment}
          />
          <ResultsSection
            settlement={settlement}
            participants={participants}
            receipt={receipt}
            items={items}
            totalCents={totalCents}
            paymentsTotal={paymentsTotal}
            lang={lang}
            copyNotice={copyNotice}
            onCopySummary={copySummary}
            onShareLink={shareLink}
            onDownloadPdf={downloadPdfReport}
            onShareSocial={shareToSocial}
          />
          <LoadedReceiptsSection receiptGroups={receiptGroups} items={items} />
          <FaqSection />

          <SiteFooter
            canInstall={!!deferredPrompt}
            onInstall={handleInstallApp}
            onPolicy={setPolicyModal}
          />
          <CookieConsentBanner onPolicy={setPolicyModal} />
          <SessionsModal
            open={sessionModalOpen}
            onClose={() => setSessionModalOpen(false)}
            storageV2={storageV2}
            newSessionName={newSessionName}
            setNewSessionName={setNewSessionName}
            newTemplateName={newTemplateName}
            setNewTemplateName={setNewTemplateName}
            onSaveSession={handleSaveSession}
            onLoadSession={handleLoadSession}
            onRenameSession={handleRenameSession}
            onDeleteSession={handleDeleteSession}
            onSaveTemplate={handleSaveTemplate}
            onApplyTemplate={handleApplyTemplate}
            onDeleteTemplate={handleDeleteTemplate}
          />
          <PolicyModal policyModal={policyModal} onClose={() => setPolicyModal(null)} />
          <TourOverlay tourStep={tourStep} setTourStep={setTourStep} />
          <ScrollTopButton visible={showScrollTop} />
        </main>
      </div>
    </I18nContext.Provider>
  );
}
