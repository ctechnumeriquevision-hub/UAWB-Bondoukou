import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="bg-white text-[#050505] max-w-2xl w-full rounded-xl border border-neutral-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4 bg-[#050505] text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#FF8A00] shrink-0" />
            <h2 id="privacy-modal-title" className="font-display font-bold text-base">
              Politique de confidentialité & Protection des données (Côte d’Ivoire)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm text-neutral-700 leading-relaxed">
          <p className="font-medium text-[#050505]">
            Conformité à la loi n° 2013-450 relative à la protection des données à caractère personnel en Côte d’Ivoire.
          </p>

          <div>
            <h3 className="font-display font-semibold text-[#050505] mb-1">
              1. Finalité du recensement
            </h3>
            <p>
              Les données collectées par l’Union des Acteurs du WiFi de Bondoukou (UAWB) servent exclusivement à structurer le secteur du Wi-Fi de proximité, cartographier la couverture territoriale, prévenir les chevauchements d’installations par la concertation et coordonner la représentation professionnelle.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-[#050505] mb-1">
              2. Isolation stricte des données sensibles
            </h3>
            <p>
              Les coordonnées GPS exactes des centrales, les numéros de téléphone WhatsApp/professionnels et les justificatifs d’adhésion à l’ANAPCIWI ne sont jamais publiés sur les pages publiques. La carte publique n’affiche que des localisations approximatives.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-[#050505] mb-1">
              3. Respect des acteurs non-membres de l’ANAPCIWI
            </h3>
            <p>
              Le statut d’adhésion à l’ANAPCIWI est une donnée strictement confidentielle destinée à la sensibilisation constructive et à la statistique globale. Aucune donnée individuelle de non-membre n’est exposée publiquement.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-[#050505] mb-1">
              4. Partage contrôlé avec l’ANAPCIWI et droits d’accès
            </h3>
            <p>
              Aucune information nominative n’est transmise à l’association nationale ANAPCIWI sans votre consentement explicite activé lors de l’inscription ou depuis votre espace personnel. Chaque exportation ou consultation de rapport officiel est journalisée. Vous disposez à tout moment d’un droit d’accès, de rectification et de retrait de consentement auprès de l’administration UAWB.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-[#050505] mb-1">
              5. Intégration cartographique Google Maps
            </h3>
            <p>
              La plateforme intègre les services de cartographie Google Maps Platform pour l’affichage géographique et la saisie de coordonnées, soumis aux conditions d’utilisation et règles de confidentialité de Google. La géolocalisation par appareil n’est activée qu’après votre autorisation explicite.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-neutral-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-[#050505] text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            J’ai compris
          </button>
        </div>
      </div>
    </div>
  );
};
