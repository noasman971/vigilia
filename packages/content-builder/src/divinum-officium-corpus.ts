// Lecture des fichiers et sémantique des renvois, d'après SetupString.pl et `getrefs`
// (horas/specials/orationes.pl) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de
// la licence : THIRD_PARTY_LICENSES.md.
/**
 * Lecture des fichiers d'une langue de Divinum Officium (web/www/<domaine>/<langue>/…).
 *
 * Repris du prototype (socle-liturgique/src/textes.ts), renommé en phase 1. Les noms suivent ceux de
 * SetupString.pl quand il en a. Les substitutions des renvois suivent la sémantique de Perl depuis la
 * comparaison avec le moteur de Divinum Officium (tools/reference, docs/fidelite.md).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MISSING_REFERENCE_MARKER_PREFIX, PREAMBLE_SECTION_NAME } from '@vigilia/content-schema';
import {
  BLANK_LINE_PATTERN,
  CONDITIONAL_PATTERN,
  evaluateCondition,
  processConditionalLines,
} from '@vigilia/liturgy-engine';

/**
 * Une section d'un fichier de Divinum Officium (« [Introitus] », « [Oratio] »…).
 * `variantCondition` : condition de l'en-tête, gardée parce qu'elle dépend du jour (vide sinon).
 * `isDayDependent` : les lignes gardent des conditions à évaluer selon le jour.
 */
export type CorpusSection = {
  name: string;
  variantCondition: string;
  lines: string[];
  isDayDependent: boolean;
};

/** Texte d'une section après résolution des renvois. */
export type ResolvedSection = {
  text: string;
  /** Vrai si le texte dépend du jour (conditions ou renvois gardés). */
  isDayDependent: boolean;
};

/** Un renvoi « @Fichier:Section:substitutions », champs absents si omis. */
type Inclusion = { file?: string; section?: string; substitutions?: string };

/** Cible trouvée d'un renvoi : son domaine, et ses variantes dans l'ordre du fichier. */
type InclusionTarget = { targetDomain: string; variants: CorpusSection[] };

/** Fichier stocké, à l'origine d'une résolution : le commun pascal en dépend. */
type ResolutionRoot = { domain: string; file: string };

/** Un renvoi à résoudre, avec le lieu où il est écrit. */
type InclusionRequest = {
  domain: string;
  file: string;
  sectionName: string;
  inclusion: Inclusion;
  depth: number;
  root: ResolutionRoot;
};

/** Sections que le commun pascal ne change pas (SetupString.pl, `get_loadtime_inclusion`). */
const PASCHAL_COMMON_EXCLUDED_SECTIONS = /Hymnus|Oratio|Lectio|Secreta|Postcommunio|Versum/i;

const SECTION_HEADER_PATTERN = new RegExp(
  String.raw`^\s*\[([\p{L}\p{N}_ #,:-]+)\](?:\s*${CONDITIONAL_PATTERN})?`,
  'iu',
);
/** Renvoi « @Fichier:Section:substitutions » (Perl `$InclusionRegex`). */
const INCLUSION_PATTERN = /^\s*@([^\n:]+)?(?::([^\n:]+?))?[^\S\n\r]*(?::(.*))?$/;
/** Profondeur maximale des renvois imbriqués. */
const MAX_INCLUSION_DEPTH = 12;
/** Début du nom des sections que `setupstring` ne résout pas dans l'office (SetupString.pl, l. 815). */
const COMMEMORATION_SECTION_PREFIX = 'Commemoratio';
/** Sections que `getrefs` cherche selon l'heure (orationes.pl, l. 997 : `/(commemoratio|Octava)/i`). */
const GETREFS_SECTION_PATTERN = /^(?:commemoratio|octava)$/i;
/** Fichier que lit le motif de `getrefs` (orationes.pl : `\@([a-z0-9\/\-]+?)\:`, sans casse). */
const GETREFS_FILE_PATTERN = /^[a-z0-9/-]+$/i;
/** Objet que lit le motif de `getrefs` (orationes.pl : `\:([a-z0-9 ]*)`, sans casse). */
const GETREFS_ITEM_PATTERN = /^[a-z0-9 ]+$/i;
/** Fichier « Feria » : `getrefs` lit alors le psautier (orationes.pl, l. 982), sans ouvrir de fichier. */
const GETREFS_FERIA_FILE_PATTERN = /^feria$/i;
/** Objet que `getrefs` traite comme une section à chercher selon l'heure (orationes.pl, l. 997). */
const GETREFS_SECTION_ITEM_PATTERN = /commemoratio|octava/i;
/** Objet dont `getrefs` construit le texte : antienne, verset, oraison (orationes.pl, l. 1026). */
const GETREFS_ORATIO_ITEM_PATTERN = /oratio/i;
/** Indices de l'heure que `getrefs` essaie : 1 (premières vêpres), 2 (laudes), 3 (secondes vêpres). */
const GETREFS_HOUR_INDICES = [1, 2, 3] as const;

/**
 * Lecture des fichiers d'une langue de Divinum Officium, avec héritages (« @Parent ») et
 * renvois (« @Fichier:Section:substitutions »).
 * Garde la trace des renvois introuvables et des substitutions refusées.
 */
export class DivinumOfficiumCorpus {
  private readonly parsedFiles = new Map<string, CorpusSection[] | null>();
  /** Renvois introuvables : « domaine/fichier [section] -> Fichier:Section ». */
  readonly missingReferences = new Set<string>();
  /** Substitutions que JavaScript ne sait pas appliquer : le texte reste inchangé. */
  readonly rejectedSubstitutions = new Set<string>();
  /** Dossier web/www de la copie de Divinum Officium. */
  readonly webRoot: string;
  /** Dossier de langue lu : « Latin », « Francais »… */
  readonly languageFolder: string;
  /** Fichiers écrits dans la base, « domaine/fichier » ; `undefined` : tous. */
  private readonly storedFiles: ReadonlySet<string> | undefined;

  /**
   * @param webRoot Dossier web/www de la copie de Divinum Officium.
   * @param languageFolder Dossier de langue : « Latin », « Francais »…
   * @param storedFiles Fichiers écrits dans la base, « domaine/fichier » (dossiers lus :
   * `includedFolders`, `includedPaths`). Par défaut, tout fichier compte comme écrit. Un renvoi gardé
   * vers un autre fichier est développé quand c'est sans effet sur le texte rendu.
   */
  constructor(webRoot: string, languageFolder: string, storedFiles?: ReadonlySet<string>) {
    this.webRoot = webRoot;
    this.languageFolder = languageFolder;
    this.storedFiles = storedFiles;
  }

  /**
   * Lit et découpe un fichier, sans résoudre ses renvois. Résultat mis en cache.
   * @param domain « missa » ou « horas ».
   * @param file Chemin sans extension, par exemple « Sancti/10-07 ».
   * @returns Les sections, préambule compris, ou `null` si le fichier n'existe pas.
   */
  readFile(domain: string, file: string): CorpusSection[] | null {
    const cacheKey = `${domain}/${file}`;
    if (this.parsedFiles.has(cacheKey)) return this.parsedFiles.get(cacheKey)!;
    const path = join(this.webRoot, domain, this.languageFolder, `${file}.txt`);
    const sections = existsSync(path) ? parseSections(readFileSync(path, 'utf8')) : null;
    this.parsedFiles.set(cacheKey, sections);
    return sections;
  }

  /**
   * Domaine où lire un fichier : la messe emprunte les communs (et tout fichier absent) à l'office.
   * @param domain Domaine demandé, « missa » ou « horas ».
   * @param file Chemin sans extension.
   * @returns « horas » ou le domaine demandé.
   */
  selectDomainForFile(domain: string, file: string): string {
    const isBorrowed = /C\d/.test(file) || !this.readFile('missa', file);
    return domain === 'missa' && isBorrowed && this.readFile('horas', file) ? 'horas' : domain;
  }

  /**
   * Sections d'un fichier, avec celles héritées de ses parents (« @Parent » dans le préambule).
   * Le titre de [Officium] remplace le premier champ de [Rank].
   * @param domain Domaine demandé, « missa » ou « horas ».
   * @param file Chemin sans extension.
   * @param visitedFiles Fichiers déjà parcourus, pour arrêter un héritage circulaire.
   * @returns Les sections propres, puis les sections héritées, sans le préambule.
   */
  listSections(domain: string, file: string, visitedFiles: string[] = []): CorpusSection[] {
    const sourceDomain = this.selectDomainForFile(domain, file);
    const ownSections = this.readFile(sourceDomain, file);
    if (!ownSections || visitedFiles.includes(`${sourceDomain}/${file}`)) return [];
    const sections = ownSections.filter((section) => section.name !== PREAMBLE_SECTION_NAME);
    const preamble = ownSections.find((section) => section.name === PREAMBLE_SECTION_NAME);
    this.addInheritedSections(sections, sourceDomain, preamble?.lines ?? [], [
      ...visitedFiles,
      `${sourceDomain}/${file}`,
    ]);
    return visitedFiles.length ? sections : applyOfficiumTitle(sections);
  }

  /**
   * Ajoute à `sections` celles des parents cités par le préambule (« @Parent »), sauf les noms déjà
   * présents. Les renvois relatifs des sections héritées sont ancrés au parent.
   */
  private addInheritedSections(
    sections: CorpusSection[],
    sourceDomain: string,
    preambleLines: readonly string[],
    visitedFiles: string[],
  ): void {
    const names = new Set(sections.map((section) => section.name));
    for (const line of preambleLines) {
      const match = INCLUSION_PATTERN.exec(line);
      if (!match?.[1] || match[2]) continue;
      const parent = match[1].trim();
      const inheritedSections = this.listSections(sourceDomain, parent, visitedFiles).filter(
        (section) => !names.has(section.name),
      );
      for (const section of inheritedSections) {
        names.add(section.name);
        sections.push({
          ...section,
          lines: section.lines.map((inheritedLine) => anchorInclusion(inheritedLine, parent, section.name)),
        });
      }
    }
  }

  /**
   * Remplace les renvois « @Fichier:Section:substitutions » par le texte visé, sur
   * `MAX_INCLUSION_DEPTH` niveaux au plus. Un renvoi introuvable devient
   * « ⟦manquant Fichier:Section⟧ » et s'ajoute à `missingReferences`.
   *
   * Comme SetupString.pl (`get_loadtime_inclusion`) : le texte inclus finit par un saut de ligne, qui
   * remplace celui du renvoi. Si une substitution ôte ce saut de ligne, la suite se colle au texte
   * inclus. Les espaces de fin ne sont retirés qu'au niveau 0.
   *
   * Un renvoi dont le texte dépend du jour n'est **pas** développé : la ligne garde le renvoi, ancré
   * (« @Fichier:Section:substitutions »), et le texte devient dépendant du jour. C'est le cas d'une
   * section qui garde des lignes conditionnelles (Divinum Officium tranche les conditions avant de
   * développer les renvois), et d'un renvoi vers une section à plusieurs variantes, à variante
   * conditionnelle, à lignes conditionnelles, ou que le commun pascal change (voir
   * `isChangedByPaschalCommon`). Le moteur de la phase 2 les résoudra, le jour connu.
   *
   * Exceptions : un renvoi d'une section gardée brute vers un fichier hors de la base est développé
   * s'il tient en une ligne fixe et non vide (`expandOutsideTarget`) ; un renvoi que Divinum Officium résout à
   * l'affichage est gardé tel quel, sans marque (`isResolvedByGetrefs`, `isOratioBuiltByGetrefs`).
   * @param domain Domaine du fichier, « missa » ou « horas ».
   * @param file Fichier de la section, sans extension.
   * @param section Section à résoudre (`listSections`).
   * @param depth Niveau de renvoi : 0 pour une section du fichier.
   * @param root Fichier stocké, à l'origine de la résolution ; par défaut, `domain` et `file`.
   * @returns Le texte résolu, et `isDayDependent: true` s'il dépend du jour.
   */
  resolveSection(
    domain: string,
    file: string,
    section: CorpusSection,
    depth = 0,
    root: ResolutionRoot = { domain, file },
  ): ResolvedSection {
    if (section.isDayDependent) return this.keepRawSection(domain, file, section, depth, root);
    let isDayDependent = false;
    let text = '';
    for (const line of section.lines) {
      const inclusion = parseInclusion(line);
      if (!inclusion) {
        text += `${line}\n`;
        continue;
      }
      const resolved = this.resolveInclusion({
        domain,
        file,
        sectionName: section.name,
        inclusion,
        depth,
        root,
      });
      isDayDependent ||= resolved.isDayDependent;
      text += resolved.text;
    }
    return { text: depth ? text : text.replace(/\s+$/, ''), isDayDependent };
  }

  /**
   * Section qui garde des lignes conditionnelles : lignes brutes, renvois ancrés mais non développés.
   * Divinum Officium tranche les conditions d'un fichier (`setupstring_parse_file`) avant de développer
   * ses renvois : un renvoi développé ici fausserait la portée des conditions. Un renvoi introuvable
   * devient la marque « ⟦manquant ». Exceptions : `keepRawInclusion`.
   */
  private keepRawSection(
    domain: string,
    file: string,
    section: CorpusSection,
    depth: number,
    root: ResolutionRoot,
  ): ResolvedSection {
    let text = '';
    for (const line of section.lines) {
      const inclusion = parseInclusion(line);
      text += inclusion
        ? this.keepRawInclusion({ domain, file, sectionName: section.name, inclusion, depth, root })
        : `${line}\n`;
    }
    return { text: depth ? text : text.replace(/\s+$/, ''), isDayDependent: true };
  }

  /**
   * Renvoi d'une section gardée brute : gardé et ancré, sauf une cible hors de la base qui tient en
   * une ligne fixe et non vide (développée, `expandOutsideTarget`) et une cible absente
   * (`resolveMissingTarget`).
   * Un renvoi que `getrefs` construit (`isOratioBuiltByGetrefs`) est toujours gardé.
   * @returns La ligne à écrire, saut de ligne compris.
   */
  private keepRawInclusion(request: InclusionRequest): string {
    const { targetFile, targetSectionName } = describeInclusionTarget(request);
    if (this.isOratioBuiltByGetrefs(request)) {
      return formatInclusion(targetFile, targetSectionName, request.inclusion.substitutions);
    }
    const found = this.findInclusionTarget(request.domain, targetFile, targetSectionName);
    if (!found) return this.resolveMissingTarget(request).text;
    return (
      this.expandOutsideTarget(found, targetFile, request) ??
      formatInclusion(targetFile, targetSectionName, request.inclusion.substitutions)
    );
  }

  /**
   * Cible hors de la base (`storedFiles`), dans une section gardée brute : le moteur de la phase 2 ne
   * pourrait pas la lire. Elle est développée, comme en phase 0, si elle tient en une ligne fixe et non
   * vide : une ligne non vide en remplace une autre (le renvoi), la portée des conditions ne change pas
   * (« sed » ôte la ligne qui précède). Une ligne vide, ou « _ », fermerait un bloc « versus » ou
   * « omittitur » (Perl `$blankline_regex`) ; plusieurs lignes, ou un texte qui dépend du jour,
   * changeraient aussi ce que rend Divinum Officium : le renvoi reste alors gardé (test:contenu vérifie
   * que les conditions de 1960 l'ôtent toujours).
   * @returns La ligne développée, saut de ligne compris, ou `null` pour garder le renvoi.
   */
  private expandOutsideTarget(
    found: InclusionTarget,
    targetFile: string,
    request: InclusionRequest,
  ): string | null {
    if (this.isStoredFile(found.targetDomain, targetFile)) return null;
    if (this.isDayDependentInclusion(found, targetFile, request)) return null;
    const { inclusion, depth, root } = request;
    const expand = () =>
      this.expandInclusion(found.targetDomain, targetFile, found.variants[0]!, inclusion, depth, root);
    // Essai sans effet de bord : un développement refusé ne note ni renvoi manquant ni substitution.
    return isSingleFixedLine(this.withoutSideEffects(expand)) ? expand().text : null;
  }

  /**
   * Le fichier est-il écrit dans la base ? Lu dans le domaine où `listSections` le trouve (la messe
   * lit les communs dans l'office).
   */
  private isStoredFile(targetDomain: string, targetFile: string): boolean {
    if (!this.storedFiles) return true;
    return this.storedFiles.has(`${this.selectDomainForFile(targetDomain, targetFile)}/${targetFile}`);
  }

  /**
   * Résout un renvoi : texte visé, renvoi gardé s'il dépend du jour ou si `getrefs` le construit à
   * l'affichage (`isOratioBuiltByGetrefs`), ou cible absente.
   */
  private resolveInclusion(request: InclusionRequest): ResolvedSection {
    const { domain, inclusion, depth, root } = request;
    const { targetFile, targetSectionName } = describeInclusionTarget(request);
    if (depth >= MAX_INCLUSION_DEPTH) return this.markMissingReference(request);
    if (this.isOratioBuiltByGetrefs(request)) {
      return keepInclusion(targetFile, targetSectionName, inclusion.substitutions);
    }
    const found = this.findInclusionTarget(domain, targetFile, targetSectionName);
    if (!found) return this.resolveMissingTarget(request);
    if (this.isDayDependentInclusion(found, targetFile, request)) {
      return keepInclusion(targetFile, targetSectionName, inclusion.substitutions);
    }
    return this.expandInclusion(found.targetDomain, targetFile, found.variants[0]!, inclusion, depth, root);
  }

  /**
   * Cible absente : renvoi gardé tel quel si Divinum Officium le résout à l'affichage
   * (`isResolvedByGetrefs`), marque « ⟦manquant » sinon.
   */
  private resolveMissingTarget(request: InclusionRequest): ResolvedSection {
    const { targetFile, targetSectionName } = describeInclusionTarget(request);
    return this.isResolvedByGetrefs(request, targetFile, targetSectionName)
      ? keepInclusion(targetFile, targetSectionName, request.inclusion.substitutions)
      : this.markMissingReference(request);
  }

  /**
   * Renvoi que Divinum Officium résout à l'affichage, selon l'heure, et non au chargement. Dans
   * l'office, `setupstring` ne développe pas les renvois d'une section [Commemoratio…] (SetupString.pl,
   * l. 815 : `index($key, 'Commemoratio') < 0`). `getrefs` les lit ensuite
   * (web/cgi-bin/horas/specials/orationes.pl, l. 997-1002) ; pour une section « Commemoratio » ou
   * « Octava », elle essaie ce nom, puis « nom indice », puis l'autre indice :
   *
   *     if ($item =~ /(commemoratio|Octava)/i) {
   *       my $ita = $1;
   *       my $a = $s{"$ita"};
   *       if (!$a) { $a = $s{"$ita $ind"}; }
   *       if (!$a) { my $i = ($ind == 2) ? 1 : 2; $a = $s{"$ita $i"}; }
   *
   * `$ind` est l'indice de l'heure (`GETREFS_HOUR_INDICES`). Seul cas retenu, rien de plus : renvoi
   * d'une section de l'office dont le nom commence par « Commemoratio » (`isReadByGetrefs` : avec ou
   * sans son fichier, « @:Octava » visant le fichier de la section), vers une section nommée
   * « Commemoratio » ou « Octava », absente du fichier visé, qui a une section « nom 1 », « nom 2 »
   * ou « nom 3 ».
   */
  private isResolvedByGetrefs(
    request: InclusionRequest,
    targetFile: string,
    targetSectionName: string,
  ): boolean {
    if (!isReadByGetrefs(request, targetFile)) return false;
    if (!GETREFS_SECTION_PATTERN.test(targetSectionName)) return false;
    const names = new Set(this.listSections(request.domain, targetFile).map((section) => section.name));
    return GETREFS_HOUR_INDICES.some((index) => names.has(`${targetSectionName} ${index}`));
  }

  /**
   * Renvoi « @Fichier:…oratio… » d'une section [Commemoratio…] de l'office : `getrefs` en construit le
   * texte à l'affichage (web/cgi-bin/horas/specials/orationes.pl, l. 1026-1135). Pour l'indice de
   * l'heure `$ind`, il écrit l'antienne « Ant $ind » et le verset « Versum $ind » du fichier visé (à
   * défaut, ceux de son commun « ex » ou « vide », ou du psautier pour un fichier du temps), puis
   * « $Oremus » et l'oraison ; aucune oraison si l'objet contient « proper ». Au temps pascal, il lit
   * C2p ou C3p au lieu de C2 ou C3 (l. 994). Développé à la lettre, le renvoi ne donnerait que
   * l'oraison, en texte fixe. Il est donc gardé tel quel, sans marque, et le texte dépend du jour.
   *
   * Seul cas retenu, comme `getrefs` le teste : renvoi lu par `getrefs` (`isReadByGetrefs` : écrit
   * avec ou sans son fichier, car `setupstring_parse_file` ancre « @:Oratio » au fichier lu avant
   * `getrefs`), fichier autre que « Feria », objet fait de lettres, chiffres et espaces, qui contient
   * « oratio » mais ni « commemoratio » ni « octava » (traités avant, l. 997 : `isResolvedByGetrefs`),
   * fichier visé présent dans l'office. Un fichier absent garde la marque « ⟦manquant ».
   * @param request Renvoi et lieu où il est écrit.
   */
  private isOratioBuiltByGetrefs(request: InclusionRequest): boolean {
    const { targetFile, targetSectionName } = describeInclusionTarget(request);
    if (!isReadByGetrefs(request, targetFile) || GETREFS_FERIA_FILE_PATTERN.test(targetFile)) return false;
    if (!GETREFS_ITEM_PATTERN.test(targetSectionName)) return false;
    if (GETREFS_SECTION_ITEM_PATTERN.test(targetSectionName)) return false;
    if (!GETREFS_ORATIO_ITEM_PATTERN.test(targetSectionName)) return false;
    return this.listSections(request.domain, targetFile).length > 0;
  }

  /** Renvoi introuvable : noté dans `missingReferences`, remplacé par la marque « ⟦manquant ». */
  private markMissingReference(request: InclusionRequest): ResolvedSection {
    const { targetFile, targetSectionName } = describeInclusionTarget(request);
    this.missingReferences.add(
      `${request.domain}/${request.file} [${request.sectionName}] -> ${targetFile}:${targetSectionName}`,
    );
    return {
      text: `${MISSING_REFERENCE_MARKER_PREFIX}${targetFile}:${targetSectionName}⟧\n`,
      isDayDependent: false,
    };
  }

  /**
   * Le texte visé dépend-il du jour ? Oui si la section visée a plusieurs variantes, une variante
   * conditionnelle ou des lignes conditionnelles, ou si le commun pascal la change.
   */
  private isDayDependentInclusion(
    found: InclusionTarget,
    targetFile: string,
    request: InclusionRequest,
  ): boolean {
    const [target] = found.variants;
    if (found.variants.length > 1 || target!.variantCondition !== '' || target!.isDayDependent) return true;
    return this.isChangedByPaschalCommon(found, targetFile, request);
  }

  /**
   * Commun pascal (SetupString.pl, `get_loadtime_inclusion`) : dans l'office, au temps pascal
   * (`$dayname[0]` contient « Pasc »), Divinum Officium remplace C1, C2, C3 (suivis de a, b, c, d)
   * par C1p, C2p, C3p dans le fichier visé, sauf si le fichier stocké contient « C1 », « C2 » ou
   * « C3 », ou si la section est une hymne, une oraison, une leçon, une secrète, une postcommunion
   * ou un verset. Rien n'est tranché ici : on regarde seulement si le texte visé change.
   * @returns Vrai si le fichier pascal manque cette section ou en donne un autre texte.
   */
  private isChangedByPaschalCommon(
    found: InclusionTarget,
    targetFile: string,
    request: InclusionRequest,
  ): boolean {
    const { root, inclusion, depth } = request;
    const targetSectionName = found.variants[0]!.name;
    if (root.domain !== 'horas' || /C[123]/.test(root.file)) return false;
    if (PASCHAL_COMMON_EXCLUDED_SECTIONS.test(targetSectionName)) return false;
    const paschalFile = targetFile.replace(/(C[123][abcd]*)(?![p\d])/g, '$1p');
    if (paschalFile === targetFile) return false;
    const paschal = this.findInclusionTarget(request.domain, paschalFile, targetSectionName);
    if (!paschal) return true;
    return this.withoutSideEffects(() => {
      const ordinaryText = this.expandInclusion(
        found.targetDomain,
        targetFile,
        found.variants[0]!,
        inclusion,
        depth,
        root,
      );
      const paschalText =
        paschal.variants.length > 1 ||
        paschal.variants[0]!.variantCondition !== '' ||
        paschal.variants[0]!.isDayDependent
          ? null
          : this.expandInclusion(
              paschal.targetDomain,
              paschalFile,
              paschal.variants[0]!,
              inclusion,
              depth,
              root,
            );
      return paschalText === null || paschalText.text !== ordinaryText.text;
    });
  }

  /** Lance une résolution d'essai sans toucher à `missingReferences` ni à `rejectedSubstitutions`. */
  private withoutSideEffects<T>(step: () => T): T {
    const missingReferences = [...this.missingReferences];
    const rejectedSubstitutions = [...this.rejectedSubstitutions];
    try {
      return step();
    } finally {
      this.missingReferences.clear();
      for (const reference of missingReferences) this.missingReferences.add(reference);
      this.rejectedSubstitutions.clear();
      for (const substitution of rejectedSubstitutions) this.rejectedSubstitutions.add(substitution);
    }
  }

  /**
   * Cherche la section visée par un renvoi, dans le domaine demandé puis dans l'autre : les communs
   * vivent dans l'office mais renvoient aussi à des propres de la messe, et inversement.
   * @returns Le domaine trouvé et les variantes de la section, ou `null`.
   */
  private findInclusionTarget(
    domain: string,
    targetFile: string,
    targetSectionName: string,
  ): InclusionTarget | null {
    for (const targetDomain of [domain, domain === 'missa' ? 'horas' : 'missa']) {
      const variants = this.listSections(targetDomain, targetFile).filter(
        (candidate) => candidate.name === targetSectionName,
      );
      if (variants.length) return { targetDomain, variants };
    }
    return null;
  }

  /**
   * Développe un renvoi : substitutions sur le texte visé, puis résolution de ses propres renvois.
   * La substitution vient avant : elle peut viser le renvoi lui-même.
   */
  private expandInclusion(
    targetDomain: string,
    targetFile: string,
    target: CorpusSection,
    inclusion: Inclusion,
    depth: number,
    root: ResolutionRoot,
  ): ResolvedSection {
    const substitutedText = this.applySubstitutions(
      `${target.lines.join('\n')}\n`,
      inclusion.substitutions ?? '',
    );
    const hasFinalNewline = substitutedText.endsWith('\n');
    const substitutedLines = (hasFinalNewline ? substitutedText.slice(0, -1) : substitutedText).split('\n');
    const resolved = this.resolveSection(
      targetDomain,
      targetFile,
      {
        ...target,
        lines: substitutedLines.map((substitutedLine) =>
          anchorInclusion(substitutedLine, targetFile, target.name),
        ),
      },
      depth + 1,
      root,
    );
    return {
      text: hasFinalNewline ? resolved.text : resolved.text.replace(/\n$/, ''),
      isDayDependent: resolved.isDayDependent,
    };
  }

  /**
   * Applique les substitutions d'un renvoi, comme `do_inclusion_substitutions` (SetupString.pl) :
   * « s/motif/remplacement/drapeaux » évalué à la façon de Perl, ou sélection de lignes (« 2 »,
   * « 2-4 », « !2 »). Une expression non reconnue va dans `rejectedSubstitutions` et le texte reste
   * inchangé.
   * @param text Texte visé, terminé par un saut de ligne comme dans Perl : `$` et `.` en dépendent.
   * @param substitutions Partie « substitutions » du renvoi, vide s'il n'y en a pas.
   * @returns Le texte substitué. Il peut avoir perdu son saut de ligne final.
   */
  applySubstitutions(text: string, substitutions: string): string {
    for (const group of substitutions.matchAll(SUBSTITUTION_PATTERN)) {
      if (group[5]) {
        text = selectLines(text, group[4] === '!', +group[5], group[6] === undefined ? undefined : +group[6]);
        continue;
      }
      const substitutedText = substituteLikePerl(text, group[1]!, group[2]!, group[3]!);
      if (substitutedText === null) this.rejectedSubstitutions.add(group[0]);
      else text = substitutedText;
    }
    return text;
  }
}

/** Substitution « s/motif/remplacement/drapeaux » ou sélection de lignes (Perl `do_inclusion_substitutions`). */
const SUBSTITUTION_PATTERN = /s\/([^/]*)\/([^/]*)\/([gism]*)|(!?)(\d+)(?:-(\d+))?/g;
/**
 * `\w` de Perl sur du texte Unicode (`\p{Word}`) : lettres et autres alphabétiques, marques, chiffres
 * décimaux, ponctuation de liaison et contrôles de jonction. Le `\w` de JavaScript s'arrête à l'ASCII.
 */
const PERL_WORD_CHARACTERS = String.raw`\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Join_Control}`;
/** Caractères de syntaxe des expressions JavaScript : un échappement devant eux est gardé. */
const REGEXP_SYNTAX_CHARACTERS = new Set([...'^$\\.*+?()[]{}|/']);
/** Échappements gardés tels quels : classes et caractères de contrôle, communs à Perl et JavaScript. */
const SHARED_ESCAPES = new Set([...'dDsSntrf']);
/** Caractères de contrôle d'un remplacement Perl (chaîne entre guillemets). */
const REPLACEMENT_ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', f: '\f' };

/**
 * Sélection de lignes de Perl : `split(/\n/)`, qui ôte les champs vides de fin, puis `splice`, puis
 * `join("\n") . "\n"`.
 * @param firstLine Numéro de la première ligne, à partir de 1.
 * @param lastLine Numéro de la dernière ligne ; une seule ligne si absent.
 */
function selectLines(text: string, isExcluding: boolean, firstLine: number, lastLine?: number): string {
  const lines = text.split('\n');
  while (lines.length && lines.at(-1) === '') lines.pop();
  const start = firstLine - 1;
  const selectedLines = lines.splice(start, lastLine === undefined ? 1 : lastLine - start);
  return `${(isExcluding ? lines : selectedLines).join('\n')}\n`;
}

/**
 * Évalue `s/motif/remplacement/drapeaux` comme Perl.
 * @returns Le texte substitué, ou `null` si le motif ou le remplacement n'est pas reconnu.
 */
function substituteLikePerl(
  text: string,
  pattern: string,
  replacement: string,
  flags: string,
): string | null {
  const translatedPattern = translatePerlPattern(pattern, flags.includes('m'));
  const replacementParts = parsePerlReplacement(replacement);
  if (translatedPattern === null || replacementParts === null) return null;
  let expression: RegExp;
  try {
    expression = new RegExp(translatedPattern, `${flags}u`);
  } catch {
    return null;
  }
  return text.replace(expression, (...replaceArguments: unknown[]) => {
    // Arguments : correspondance, groupes, puis la position (un nombre).
    const positionIndex = replaceArguments.findIndex((argument) => typeof argument === 'number');
    return buildPerlReplacement(replacementParts, replaceArguments.slice(0, positionIndex));
  });
}

/** État de la traduction d'un motif : caractères, position, classe ouverte, texte produit. */
type PatternTranslation = {
  characters: string[];
  index: number;
  isInClass: boolean;
  isMultiline: boolean;
  translated: string;
};

/**
 * Traduit un motif Perl en motif JavaScript (drapeau `u`). Ce qui diffère :
 * - `$` sans `/m` vaut aussi avant un saut de ligne final : `(?=\n?$)` ;
 * - `^` avec `/m` ne vaut pas après un saut de ligne final ;
 * - `\w` et `\W` couvrent l'Unicode ;
 * - un échappement devant une ponctuation donne la ponctuation (`\,` donne `,`) ;
 * - une accolade qui n'ouvre pas un quantificateur est littérale.
 * @returns Le motif traduit, ou `null` pour ce qui n'est pas pris en charge (interpolation de
 * variable, `\b`, `\A`, `\z`, classes POSIX…).
 */
function translatePerlPattern(pattern: string, isMultiline: boolean): string | null {
  const state: PatternTranslation = {
    characters: [...pattern],
    index: 0,
    isInClass: false,
    isMultiline,
    translated: '',
  };
  for (; state.index < state.characters.length; state.index++) {
    const character = state.characters[state.index]!;
    const isTranslated =
      character === '\\'
        ? translateBackslash(state)
        : state.isInClass
          ? translateClassCharacter(state, character)
          : translatePatternCharacter(state, character);
    if (!isTranslated) return null;
  }
  return state.isInClass ? null : state.translated;
}

/** Traduit un échappement (« \w », « \, », « \p{L} »…). @returns `false` s'il n'est pas pris en charge. */
function translateBackslash(state: PatternTranslation): boolean {
  const nextCharacter = state.characters[state.index + 1] ?? '';
  state.index++;
  if (nextCharacter === 'p' || nextCharacter === 'P') return translateUnicodeProperty(state, nextCharacter);
  const escape = translatePerlEscape(nextCharacter, state.isInClass);
  if (escape === null) return false;
  state.translated += escape;
  return true;
}

/** Propriété Unicode : « \p{L} » ou « \pL ». `state.index` est sur le « p ». */
function translateUnicodeProperty(state: PatternTranslation, letter: string): boolean {
  const { characters, index } = state;
  const propertyEnd = characters[index + 1] === '{' ? characters.indexOf('}', index) : index + 1;
  const property = characters.slice(index + 1, propertyEnd + 1).join('');
  if (propertyEnd < 0 || !/^(?:\{[\p{L}_=]+\}|\p{L})$/u.test(property)) return false;
  state.translated += `\\${letter}${property.startsWith('{') ? property : `{${property}}`}`;
  state.index = propertyEnd;
  return true;
}

/** Caractère dans une classe « […] ». @returns `false` pour une classe POSIX. */
function translateClassCharacter(state: PatternTranslation, character: string): boolean {
  if (character === '[' && state.characters[state.index + 1] === ':') return false;
  state.translated += character === '[' ? '\\[' : character;
  if (character === ']') state.isInClass = false;
  return true;
}

/** Ouvre une classe ; « ] » juste après « [ » ou « [^ » est littéral en Perl. */
function openCharacterClass(state: PatternTranslation): void {
  state.isInClass = true;
  state.translated += '[';
  if (state.characters[state.index + 1] === '^') {
    state.translated += '^';
    state.index++;
  }
  if (state.characters[state.index + 1] === ']') {
    state.translated += '\\]';
    state.index++;
  }
}

/** Accolade : quantificateur « {n,m} » gardé, sinon accolade littérale. */
function translateOpeningBrace(state: PatternTranslation): void {
  const quantifier = /^\{\d+(?:,\d*)?\}/.exec(state.characters.slice(state.index).join(''))?.[0];
  state.translated += quantifier ?? '\\{';
  if (quantifier) state.index += quantifier.length - 1;
}

/** Caractère hors d'une classe. @returns `false` pour une variable interpolée ou un groupe inconnu. */
function translatePatternCharacter(state: PatternTranslation, character: string): boolean {
  const nextCharacter = state.characters[state.index + 1] ?? '';
  switch (character) {
    case '[':
      openCharacterClass(state);
      return true;
    case ']':
    case '}':
      state.translated += `\\${character}`;
      return true;
    case '{':
      translateOpeningBrace(state);
      return true;
    case '$':
      // Ailleurs qu'en fin de motif ou de groupe, Perl lirait une variable.
      if (nextCharacter !== '' && nextCharacter !== ')' && nextCharacter !== '|') return false;
      state.translated += state.isMultiline ? '$' : String.raw`(?=\n?$)`;
      return true;
    case '^':
      state.translated += state.isMultiline ? String.raw`(?:(?<![\s\S])|(?<=\n)(?=[\s\S]))` : '^';
      return true;
    case '@':
      // « @nom » serait un tableau interpolé.
      if (/^[A-Za-z_{:$]$/.test(nextCharacter)) return false;
      state.translated += character;
      return true;
    case '(': {
      const groupStart = state.characters.slice(state.index + 1, state.index + 4).join('');
      if (groupStart.startsWith('?') && !/^\?(?::|=|!|<[=!]|<[A-Za-z])/.test(groupStart)) return false;
      state.translated += character;
      return true;
    }
    default:
      state.translated += character;
      return true;
  }
}

/** Traduit l'échappement `\c` d'un motif Perl, ou renvoie `null` s'il n'est pas pris en charge. */
function translatePerlEscape(character: string, isInClass: boolean): string | null {
  if (character === 'w') return isInClass ? PERL_WORD_CHARACTERS : `[${PERL_WORD_CHARACTERS}]`;
  if (character === 'W') return isInClass ? null : `[^${PERL_WORD_CHARACTERS}]`;
  if (SHARED_ESCAPES.has(character)) return `\\${character}`;
  // Référence arrière (\1 à \9), hors d'une classe où Perl lirait un caractère octal.
  if (/^[1-9]$/.test(character)) return isInClass ? null : `\\${character}`;
  if (!character || /^[A-Za-z0-9]$/.test(character)) return null;
  const isSyntaxCharacter = REGEXP_SYNTAX_CHARACTERS.has(character) || (isInClass && character === '-');
  return isSyntaxCharacter ? `\\${character}` : character;
}

/** Morceau d'un remplacement Perl : texte, groupe capturé (0 pour `$&`) ou changement de casse. */
type ReplacementPart =
  | { kind: 'text'; text: string }
  | { kind: 'capture'; captureIndex: number }
  | { kind: 'case'; operator: string };

/**
 * Découpe un remplacement Perl, lu comme une chaîne entre guillemets : `$1`, `\1`, `$&`, `\n`, `\t`,
 * `\L`, `\U`, `\E`, `\l`, `\u`, ponctuation échappée.
 * @returns Les morceaux, ou `null` pour une variable interpolée ou un échappement inconnu.
 */
function parsePerlReplacement(replacement: string): ReplacementPart[] | null {
  const characters = [...replacement];
  const parts: ReplacementPart[] = [];
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index]!;
    const nextCharacter = characters[index + 1] ?? '';
    if (character === '\\') {
      index++;
      if (/^[1-9]$/.test(nextCharacter)) parts.push({ kind: 'capture', captureIndex: +nextCharacter });
      else if (/^[LUElu]$/.test(nextCharacter)) parts.push({ kind: 'case', operator: nextCharacter });
      else if (Object.hasOwn(REPLACEMENT_ESCAPES, nextCharacter))
        parts.push({ kind: 'text', text: REPLACEMENT_ESCAPES[nextCharacter]! });
      else if (!nextCharacter || /^[A-Za-z0-9]$/.test(nextCharacter)) return null;
      else parts.push({ kind: 'text', text: nextCharacter });
      continue;
    }
    if (character === '$') {
      const captureNumber = /^(?:[1-9]\d*|&)/.exec(characters.slice(index + 1).join(''))?.[0];
      if (!captureNumber) return null;
      parts.push({ kind: 'capture', captureIndex: captureNumber === '&' ? 0 : +captureNumber });
      index += captureNumber.length;
      continue;
    }
    if (character === '@' && /^[A-Za-z_{:$]$/.test(nextCharacter)) return null;
    parts.push({ kind: 'text', text: character });
  }
  return parts;
}

/**
 * Construit le remplacement : `\L` et `\U` jusqu'à `\E`, `\l` et `\u` sur le caractère suivant,
 * même s'il vient d'un groupe plus loin (Perl compile « \u$1x » en `ucfirst($1 . "x")`).
 * @param captures Correspondance entière, puis les groupes ; un groupe absent vaut « ».
 */
function buildPerlReplacement(parts: ReplacementPart[], captures: unknown[]): string {
  let caseMode = '',
    nextCharacterCase = '',
    replacement = '';
  for (const part of parts) {
    if (part.kind === 'case') {
      if (part.operator === 'l' || part.operator === 'u') nextCharacterCase = part.operator;
      else caseMode = part.operator === 'E' ? '' : part.operator;
      continue;
    }
    const capture = part.kind === 'capture' ? captures[part.captureIndex] : part.text;
    let value = typeof capture === 'string' ? capture : '';
    if (caseMode === 'L') value = value.toLowerCase();
    if (caseMode === 'U') value = value.toUpperCase();
    if (nextCharacterCase && value) {
      const [firstCharacter = '', ...otherCharacters] = value;
      value =
        (nextCharacterCase === 'u' ? firstCharacter.toUpperCase() : firstCharacter.toLowerCase()) +
        otherCharacters.join('');
      nextCharacterCase = '';
    }
    replacement += value;
  }
  return replacement;
}

/**
 * Complète un renvoi relatif (« @:Section », « @Fichier ») avec le fichier et la section d'origine.
 * @param line Ligne d'une section.
 * @param file Fichier d'origine.
 * @param sectionName Section d'origine.
 * @returns La ligne, avec un renvoi ancré si c'en est un.
 */
function anchorInclusion(line: string, file: string, sectionName: string): string {
  const match = line.startsWith('@') ? INCLUSION_PATTERN.exec(line) : null;
  return match ? `@${match[1] ?? file}:${match[2] ?? sectionName}${match[3] ? ':' + match[3] : ''}` : line;
}

/**
 * Fichier et section visés par un renvoi : ceux du renvoi, ou ceux du lieu où il est écrit.
 * @param request Renvoi et lieu.
 */
function describeInclusionTarget(request: InclusionRequest): {
  targetFile: string;
  targetSectionName: string;
} {
  return {
    targetFile: (request.inclusion.file ?? request.file).trim(),
    targetSectionName: (request.inclusion.section ?? request.sectionName).trim(),
  };
}

/**
 * Renvoi que `getrefs` lit (orationes.pl, l. 966-974) : dans une section de l'office dont le nom
 * commence par « Commemoratio » (que `setupstring` ne développe pas, SetupString.pl l. 815), vers un
 * fichier dont le nom suit le motif de `getrefs`. Écrit avec ou sans son fichier : `setupstring_parse_file`
 * ancre « @:X » en « @<fichier lu>:X » (SetupString.pl, l. 352-357) avant que `getrefs` le lise ;
 * `targetFile` est alors le fichier de la section (`describeInclusionTarget`).
 * @param request Renvoi et lieu où il est écrit.
 * @param targetFile Fichier visé.
 */
function isReadByGetrefs(request: InclusionRequest, targetFile: string): boolean {
  const { domain, sectionName } = request;
  if (domain !== 'horas' || !sectionName.startsWith(COMMEMORATION_SECTION_PREFIX)) return false;
  return GETREFS_FILE_PATTERN.test(targetFile);
}

/**
 * Ligne d'un renvoi gardé, ancré : « @Fichier:Section » ou « @Fichier:Section:substitutions ».
 * @param targetFile Fichier visé.
 * @param targetSectionName Section visée.
 * @param substitutions Substitutions du renvoi, s'il y en a.
 */
function formatInclusion(targetFile: string, targetSectionName: string, substitutions?: string): string {
  return `@${targetFile}:${targetSectionName}${substitutions ? `:${substitutions}` : ''}\n`;
}

/**
 * Renvoi gardé, ancré : le texte devient dépendant du jour.
 * @param targetFile Fichier visé.
 * @param targetSectionName Section visée.
 * @param substitutions Substitutions du renvoi, s'il y en a.
 */
function keepInclusion(
  targetFile: string,
  targetSectionName: string,
  substitutions?: string,
): ResolvedSection {
  return { text: formatInclusion(targetFile, targetSectionName, substitutions), isDayDependent: true };
}

/**
 * Le texte développé tient-il en une ligne fixe, finie par son saut de ligne, non vide pour les
 * conditions (`BLANK_LINE_PATTERN` : ni rien, ni des espaces, ni « _ » seul), que
 * `processConditionalLines` laisse telle quelle (ni condition ni « ~ » en tête) ? Le renvoi qu'elle
 * remplace n'est pas vide : une ligne vide déplacerait la fin d'un bloc « versus » ou « omittitur ».
 * @param resolved Texte développé d'un renvoi.
 */
function isSingleFixedLine(resolved: ResolvedSection): boolean {
  const [line = '', ...rest] = resolved.text.split('\n');
  if (resolved.isDayDependent || rest.length !== 1 || rest[0] !== '') return false;
  if (BLANK_LINE_PATTERN.test(line)) return false;
  const processed = processConditionalLines([line]);
  return !processed.isDayDependent && processed.lines.length === 1 && processed.lines[0] === line;
}

/**
 * Lit un renvoi « @Fichier:Section:substitutions » (Perl `$InclusionRegex`).
 * @param line Ligne d'une section.
 * @returns Les champs du renvoi, ou `null` si la ligne n'en est pas un.
 */
function parseInclusion(line: string): Inclusion | null {
  const match = line.startsWith('@') ? INCLUSION_PATTERN.exec(line) : null;
  if (!match) return null;
  return { file: match[1], section: match[2], substitutions: match[3] };
}

/**
 * Le titre de [Officium] remplace le premier champ de [Rank] ; sans [Rank], le titre en tient lieu.
 * @param sections Sections d'un fichier, héritées comprises.
 * @returns Les sections, [Rank] mis à jour.
 */
function applyOfficiumTitle(sections: CorpusSection[]): CorpusSection[] {
  const title = sections
    .find((section) => section.name === 'Officium')
    ?.lines.find((line) => line.trim())
    ?.trim();
  if (!title) return sections;
  const rank = sections.find((section) => section.name === 'Rank');
  if (!rank) {
    return [...sections, { name: 'Rank', variantCondition: '', lines: [title], isDayDependent: false }];
  }
  return sections.map((section) =>
    section === rank
      ? {
          ...section,
          lines: section.lines.map((line, index) =>
            index ? line : [title, ...line.split(';;').slice(1)].join(';;'),
          ),
        }
      : section,
  );
}

/** Nouvelle section vide. */
function createSection(name: string, variantCondition: string): CorpusSection {
  return { name, variantCondition, lines: [], isDayDependent: false };
}

/**
 * Ouvre la section d'un en-tête. Fausse pour 1960 : écartée (`null`). Vraie : elle remplace les
 * versions précédentes. Dépend du jour : elle s'ajoute comme variante.
 */
function startSection(sections: CorpusSection[], name: string, condition: string): CorpusSection | null {
  const truth = evaluateCondition(condition);
  if (truth === false) return null;
  const section = createSection(name, truth === null ? condition : '');
  if (truth === true)
    for (let index = sections.length - 1; index >= 0; index--)
      if (sections[index]!.name === name) sections.splice(index, 1);
  sections.push(section);
  return section;
}

/**
 * Ôte les lignes vides de fin et tranche les conditions des lignes pour 1960. Une section qui dépend
 * du jour reste brute : l'app rejouera `processConditionalLines` avec son contexte.
 */
function settleSectionLines(section: CorpusSection): void {
  while (section.lines.length && !section.lines.at(-1)!.trim()) section.lines.pop();
  const processed = processConditionalLines(section.lines);
  if (processed.isDayDependent) section.isDayDependent = true;
  else section.lines = processed.lines;
}

/**
 * Découpe le texte brut d'un fichier en sections et tranche les conditions pour 1960
 * (`evaluateCondition`, `processConditionalLines`). Une section dont la condition est fausse est
 * écartée ; une condition qui dépend du jour est gardée.
 * @param rawText Contenu du fichier, BOM éventuel compris.
 * @returns Les sections, la première étant le préambule (`PREAMBLE_SECTION_NAME`).
 */
export function parseSections(rawText: string): CorpusSection[] {
  const sections: CorpusSection[] = [createSection(PREAMBLE_SECTION_NAME, '')];
  let currentSection: CorpusSection | null = sections[0]!;
  // Retire la marque d'ordre des octets (BOM, U+FEFF) en tête de fichier.
  for (const line of rawText.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = line.startsWith('[') ? SECTION_HEADER_PATTERN.exec(line) : null;
    if (match) currentSection = startSection(sections, match[1]!, (match[3] ?? '').trim());
    else currentSection?.lines.push(line);
  }
  for (const section of sections) settleSectionLines(section);
  return sections;
}
