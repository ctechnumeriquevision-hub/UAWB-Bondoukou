import React, { useState } from 'react';
import { Calendar, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { deleteNewsArticle, saveNewsArticle } from '../services/uawbService';
import {
  BRAND_ASSETS,
  NEWS_CATEGORY_LABELS,
  type NewsArticle,
  type NewsCategory,
} from '../types/uawb';

interface NewsSectionProps {
  news: NewsArticle[];
  onRefresh?: () => void;
}

export const NewsSection: React.FC<NewsSectionProps> = ({ news }) => {
  const { firebaseUser, actorPublic, isAdmin } = useAuth();
  const [filterCat, setFilterCat] = useState<'all' | NewsCategory>('all');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NewsCategory>('communique');
  const [dateLabel, setDateLabel] = useState(
    new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  );
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(BRAND_ASSETS.newsAssembly);

  const filtered = filterCat === 'all' ? news : news.filter((n) => n.category === filterCat);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length < 480000) {
        setImageUrl(reader.result);
      } else {
        setErrorMsg("L'image sélectionnée est trop volumineuse (max ~350 Ko).");
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAdmin) return;
    setErrorMsg(null);
    if (title.trim().length < 3 || description.trim().length < 10) {
      setErrorMsg('Veuillez renseigner un titre et une description complète.');
      return;
    }
    setSaving(true);
    try {
      await saveNewsArticle({
        title,
        category,
        dateLabel,
        description,
        imageUrl,
        authorUid: firebaseUser.uid,
        authorName: actorPublic?.fullName || firebaseUser.displayName || 'Administration UAWB',
        isPublished: true,
      });
      setTitle('');
      setDescription('');
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la publication.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <p className="text-xs font-semibold text-[#FF8A00] mb-1">
            Espace Actualités & Communication
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#050505]">
            Communiqués, Assemblées et Formations
          </h1>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#050505] text-white text-sm font-medium hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#FF8A00]" />
            {showForm ? 'Fermer le formulaire' : 'Publier une annonce'}
          </button>
        )}
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterCat('all')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            filterCat === 'all'
              ? 'bg-[#050505] text-white'
              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
          }`}
        >
          Toutes ({news.length})
        </button>
        {(Object.keys(NEWS_CATEGORY_LABELS) as NewsCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              filterCat === cat
                ? 'bg-[#050505] text-white'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            {NEWS_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Admin Publish Form */}
      {isAdmin && showForm && (
        <form
          onSubmit={handlePublish}
          className="p-6 rounded-xl border border-neutral-200 bg-neutral-50 space-y-5"
        >
          <h2 className="font-display font-bold text-lg text-[#050505]">
            Publier un communiqué ou événement UAWB
          </h2>
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Titre de l’annonce *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex : Assemblée générale ordinaire de l’UAWB Bondoukou"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Catégorie *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as NewsCategory)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
              >
                {(Object.keys(NEWS_CATEGORY_LABELS) as NewsCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {NEWS_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Date ou période affichée *
              </label>
              <input
                type="text"
                required
                value={dateLabel}
                onChange={(e) => setDateLabel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Image d’illustration (fichier ou visuel par défaut)
              </label>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-medium cursor-pointer hover:border-[#FF8A00]">
                  <ImageIcon className="w-4 h-4 text-[#FF8A00]" />
                  Importer une image
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                <select
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="flex-1 px-3 py-2.5 rounded-lg border border-neutral-300 bg-white text-xs"
                >
                  <option value={BRAND_ASSETS.newsAssembly}>Visuel Réunion / AG</option>
                  <option value={BRAND_ASSETS.newsTraining}>Visuel Formation technique</option>
                  <option value={BRAND_ASSETS.heroNetwork}>Visuel Infrastructure Bondoukou</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Description complète *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Rédigez le contenu du communiqué, l’ordre du jour ou le compte rendu..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#FF8A00]"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#FF8A00] text-[#050505] text-sm font-semibold hover:bg-[#ff9c26] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Publication...' : 'Publier maintenant'}
            </button>
          </div>
        </form>
      )}

      {/* Articles Grid */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-xl border border-neutral-200 text-center text-sm text-[#777777]">
          Aucune publication dans cette catégorie pour le moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((article) => (
            <article
              key={article.id}
              className="rounded-xl border border-neutral-200 bg-white overflow-hidden flex flex-col"
            >
              <div className="h-48 bg-neutral-100 overflow-hidden">
                {article.imageUrl ? (
                  <img
                    src={article.imageUrl}
                    alt={article.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#050505] flex items-center justify-center">
                    <Calendar className="w-7 h-7 text-[#FF8A00]" />
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#777777] mb-2">
                    <span>{NEWS_CATEGORY_LABELS[article.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.dateLabel}</span>
                    {article.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FF8A00] font-medium">Démo</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display font-bold text-base text-[#050505] mb-2">
                    {article.title}
                  </h3>
                  <p className="text-sm text-[#777777] leading-relaxed whitespace-pre-line">
                    {article.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-[#777777]">
                  <span>Par {article.authorName}</span>
                  {isAdmin && !article.id.startsWith('demo_news_') && (
                    <button
                      type="button"
                      onClick={() => void deleteNewsArticle(article.id)}
                      className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
