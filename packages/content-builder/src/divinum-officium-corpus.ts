// Lecture des fichiers et sémantique des renvois, d'après SetupString.pl et `getrefs`
// (horas/specials/orationes.pl) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de
// la licence : THIRD_PARTY_LICENSES.md.
/**
 * Lecture des fichiers d'une langue de Divinum Officium (web/www/<domaine>/<langue>/…).
 *
 * Repris du prototype (socle-liturgique/src/textes.ts), renommé en phase 1. Les noms suivent ceux de
 * SetupString.pl quand il en a. Les substitutions des renvois suivent la sémantique de Perl depuis la
 * comparaison avec le moteur de Divinum Officium (tools/reference, docs/fidelite.md). Leur code est
 * dans le moteur depuis la phase 2 (`liturgy-engine/src/text/perl-substitution.ts`), qui s'en sert
 * aussi pour les renvois gardés.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MISSING_REFERENCE_MARKER_PREFIX, PREAMBLE_SECTION_NAME } from '@vigilia/content-schema';
import {
  applyInclusionSubstitutions,
  BLANK_LINE_PATTERN,
  CONDITIONAL_PATTERN,
  escapeFixedText,
  evaluateCondition,
  INCLUSION_PATTERN,
  parseInclusion,
  processConditionalLines,
  type Inclusion,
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

/** Texte d'une section après résolution des renvois, ou texte brut d'un fichier hors langue. */
export type ResolvedSection = {
  text: string;
  /**
   * Vrai si le texte dépend du contexte de lecture : du jour (conditions, renvois gardés) ou du
   * domaine du lecteur (renvoi de domaine, `isDomainDependentInclusion`).
   */
  isDayDependent: boolean;
};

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
  /**
   * Renvois gardés pour leur seul domaine (`isDomainDependentInclusion`) :
   * « domaine/fichier [section] -> Fichier:Section », au lieu où le renvoi est écrit.
   */
  readonly domainReferences = new Set<string>();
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
   * Lit un fichier que Divinum Officium range hors du dossier de langue
   * (web/www/<domaine>/<fichier>.txt), comme `do_read` : un gabarit d'heure, « Ordinarium/Laudes »
   * (web/cgi-bin/horas/horas.pl, l. 587-610, `getordinarium`). Rien n'est tranché ni résolu : le texte
   * garde toutes ses conditions, même celles que 1960 suffit à trancher. C'est
   * `process_conditional_lines` qui les juge à l'affichage, le jour connu.
   * @param domain « missa » ou « horas ».
   * @param file Chemin sans extension, dossier compris.
   * @returns Le texte du fichier, espaces de fin ôtés comme pour tout texte de la base ;
   * `isDayDependent` si au moins une ligne est une condition.
   * @throws Error si le fichier a un en-tête de section : il ne se lirait pas d'un seul tenant.
   */
  readLanguageIndependentFile(domain: string, file: string): ResolvedSection {
    const lines = splitFileLines(readFileSync(join(this.webRoot, domain, `${file}.txt`), 'utf8'));
    const header = lines.find((line) => line.startsWith('[') && SECTION_HEADER_PATTERN.test(line));
    if (header !== undefined) {
      throw new Error(
        `${domain}/${file} : en-tête de section « ${header} » dans un fichier hors langue ` +
          '(languageIndependentFolders), lu d’un seul tenant.',
      );
    }
    const isDayDependent = hasConditionalLines(lines);
    return {
      text: finishStoredText(lines.join('\n'), PREAMBLE_SECTION_NAME, isDayDependent),
      isDayDependent,
    };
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
   *
   * Chaque parent est cherché depuis le domaine demandé, comme le fait Divinum Officium : l'héritage
   * appelle `setupstring($calledlang, …)` (SetupString.pl l. 796-802), qui part de `$datafolder`
   * (`setupstring_layers`, l. 555). La messe lit donc dans `missa` le parent d'un fichier qu'elle
   * emprunte à l'office, s'il y existe et n'est pas un commun (ADR 0008, section 4.5, point 2).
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
    this.addInheritedSections(sections, domain, listPreambleParents(ownSections), [
      ...visitedFiles,
      `${sourceDomain}/${file}`,
    ]);
    return visitedFiles.length ? sections : applyOfficiumTitle(sections);
  }

  /**
   * Ajoute à `sections` celles des parents cités par le préambule (« @Parent »), sauf les noms déjà
   * présents. Les renvois relatifs des sections héritées sont ancrés au parent.
   * @param domain Domaine demandé : chaque parent y est cherché (`listSections`).
   */
  private addInheritedSections(
    sections: CorpusSection[],
    domain: string,
    parents: readonly string[],
    visitedFiles: string[],
  ): void {
    const names = new Set(sections.map((section) => section.name));
    for (const parent of parents) {
      const inheritedSections = this.listSections(domain, parent, visitedFiles).filter(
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
   *
   * Un renvoi de domaine est gardé aussi (`isDomainDependentInclusion`) : le texte dépend alors du
   * domaine du lecteur. Au niveau 0, les lignes d'un texte dépendant du jour qui ne sont pas brutes
   * sont échappées (`finishStoredText`). Au niveau 0 encore, une section héritée que la messe hérite
   * d'un autre texte devient le renvoi « @Parent:Section » (`findDomainDependentParent`).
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
    const domainParent = depth ? null : this.findDomainDependentParent(domain, file, section);
    if (domainParent) return this.keepInheritedSection(file, section.name, domainParent);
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
    if (depth) return { text, isDayDependent };
    return { text: finishStoredText(text, section.name, isDayDependent), isDayDependent };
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
   * que les conditions de 1960 l'ôtent toujours). Un renvoi de domaine reste gardé aussi.
   * @returns La ligne développée, saut de ligne compris, ou `null` pour garder le renvoi.
   */
  private expandOutsideTarget(
    found: InclusionTarget,
    targetFile: string,
    request: InclusionRequest,
  ): string | null {
    if (this.isStoredFile(found.targetDomain, targetFile)) return null;
    if (this.isDayDependentInclusion(found, targetFile, request)) return null;
    if (this.isDomainDependentInclusion(found, targetFile, request)) {
      this.noteDomainReference(request);
      return null;
    }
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
   * Résout un renvoi : texte visé, renvoi gardé s'il dépend du jour, du domaine du lecteur
   * (`isDomainDependentInclusion`) ou si `getrefs` le construit à l'affichage
   * (`isOratioBuiltByGetrefs`), ou cible absente.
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
    if (this.isDomainDependentInclusion(found, targetFile, request)) {
      this.noteDomainReference(request);
      return keepInclusion(targetFile, targetSectionName, inclusion.substitutions);
    }
    return this.expandInclusion(found.targetDomain, targetFile, found.variants[0]!, inclusion, depth, root);
  }

  /**
   * Renvoi de domaine (ADR 0008, section 4.5, point 2). La messe lit dans l'office les communs et les
   * fichiers qu'elle n'a pas (`selectDomainForFile`, SetupString.pl l. 570-573). Elle résout pourtant
   * chaque renvoi d'un tel texte depuis son propre dossier, par la même règle : `get_loadtime_inclusion`
   * (l. 514-540) appelle `setupstring`, qui part de `$datafolder`. Ainsi `horas/Commune/C10b [Oratio]`
   * (`@Sancti/01-01`) donne à la messe l'oraison de `missa/Sancti/01-01`, à l'office celle de
   * `horas/Sancti/01-01`. Le renvoi est gardé quand les deux textes diffèrent : le moteur le résout
   * dans le domaine du lecteur.
   *
   * Vrai si le texte stocké est un texte de l'office que la messe lit, si la cible que lirait la messe
   * vient de l'autre domaine, et si son texte développé (ou sa nature : variantes, conditions) diffère
   * de celui de l'office. La messe ne connaît pas le commun pascal : sa cible est développée comme
   * pour un texte de la messe.
   */
  private isDomainDependentInclusion(
    found: InclusionTarget,
    targetFile: string,
    request: InclusionRequest,
  ): boolean {
    const { root, inclusion, depth } = request;
    if (root.domain !== 'horas' || this.selectDomainForFile('missa', root.file) !== 'horas') return false;
    const massTarget = this.findInclusionTarget('missa', targetFile, found.variants[0]!.name);
    if (!massTarget) return false;
    const officeSource = this.selectDomainForFile(found.targetDomain, targetFile);
    if (this.selectDomainForFile(massTarget.targetDomain, targetFile) === officeSource) return false;
    const massRequest = { ...request, root: { domain: 'missa', file: root.file } };
    if (this.isDayDependentInclusion(massTarget, targetFile, massRequest)) return true;
    return this.withoutSideEffects(() => {
      const office = this.expandInclusion(
        found.targetDomain,
        targetFile,
        found.variants[0]!,
        inclusion,
        depth,
        root,
      );
      const mass = this.expandInclusion(
        massTarget.targetDomain,
        targetFile,
        massTarget.variants[0]!,
        inclusion,
        depth,
        massRequest.root,
      );
      return office.text !== mass.text || office.isDayDependent !== mass.isDayDependent;
    });
  }

  /** Note un renvoi de domaine dans `domainReferences`, au lieu où il est écrit. */
  private noteDomainReference(request: InclusionRequest): void {
    const { targetFile, targetSectionName } = describeInclusionTarget(request);
    this.domainReferences.add(
      `${request.domain}/${request.file} [${request.sectionName}] -> ${targetFile}:${targetSectionName}`,
    );
  }

  /**
   * Héritage de domaine (ADR 0008, section 4.5, point 2) : la même règle que
   * `isDomainDependentInclusion`, pour une section héritée par le préambule (« @Parent »). Divinum
   * Officium lit le parent depuis le dossier du lecteur (`listSections`). Ainsi
   * `horas/Sancti/Urbis/05-03` (« @Sancti/05-03 », absent de la messe) hérite pour l'office
   * l'oraison de `horas/Sancti/05-03`, pour la messe celle de `missa/Sancti/05-03`. La section est
   * alors gardée comme renvoi « @Parent:Section », que le moteur résout dans le domaine du lecteur :
   * Divinum Officium donne le même texte à un renvoi et à un héritage (`get_loadtime_inclusion` lit
   * le parent par le même `setupstring`, l. 531).
   *
   * Vrai pour une section héritée d'un fichier de l'office que la messe lit, venue du même parent pour
   * les deux domaines, sans variante pour l'office, dont la messe hérite un autre texte. Limites,
   * écrites dans docs/modele-de-donnees.md : section que seule la messe hérite (Introitus…), ou que
   * seul l'office hérite ; parent différent ; variantes.
   * @returns Le parent cité par le préambule, à garder en renvoi, ou `null`.
   */
  private findDomainDependentParent(domain: string, file: string, section: CorpusSection): string | null {
    if (domain !== 'horas' || this.selectDomainForFile('missa', file) !== 'horas') return null;
    const parent = this.findInheritanceParent('horas', file, section.name);
    if (!parent || this.findInheritanceParent('missa', file, section.name) !== parent) return null;
    const isNamed = (candidate: CorpusSection) => candidate.name === section.name;
    const office = this.listSections('horas', file).filter(isNamed);
    const mass = this.listSections('missa', file).filter(isNamed);
    if (office.length !== 1 || office[0]!.variantCondition !== '') return null;
    if (describeVariants(office) === describeVariants(mass)) return null;
    return this.isSameInheritedText(file, office[0]!, mass) ? null : parent;
  }

  /**
   * Parent du préambule qui donne une section au fichier, pour le domaine demandé : le premier qui l'a
   * (`listPreambleParents`).
   * @returns Le parent, ou `null` si la section est propre au fichier ou absente.
   */
  private findInheritanceParent(domain: string, file: string, sectionName: string): string | null {
    const sourceDomain = this.selectDomainForFile(domain, file);
    const ownSections = this.readFile(sourceDomain, file) ?? [];
    if (ownSections.some((candidate) => candidate.name === sectionName)) return null;
    const visitedFiles = [`${sourceDomain}/${file}`];
    const hasSection = (parent: string) =>
      this.listSections(domain, parent, visitedFiles).some((candidate) => candidate.name === sectionName);
    return listPreambleParents(ownSections).find(hasSection) ?? null;
  }

  /**
   * Les deux héritages donnent-ils le même texte fixe ? Comparés résolus (niveau 1 : ni échappement ni
   * nouvel essai d'héritage), l'office depuis `horas`, la messe depuis `missa`, sans effet de bord.
   */
  private isSameInheritedText(file: string, office: CorpusSection, mass: readonly CorpusSection[]): boolean {
    if (mass.length !== 1 || mass[0]!.variantCondition !== '') return false;
    return this.withoutSideEffects(() => {
      const officeText = this.resolveSection('horas', file, office, 1);
      const massText = this.resolveSection('missa', file, mass[0]!, 1, { domain: 'missa', file });
      return !officeText.isDayDependent && !massText.isDayDependent && officeText.text === massText.text;
    });
  }

  /** Section héritée gardée comme renvoi de domaine « @Parent:Section », notée dans `domainReferences`. */
  private keepInheritedSection(file: string, sectionName: string, parent: string): ResolvedSection {
    this.domainReferences.add(`horas/${file} [${sectionName}] -> ${parent}:${sectionName}`);
    return { text: formatInclusion(parent, sectionName).trimEnd(), isDayDependent: true };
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

  /**
   * Lance une résolution d'essai sans toucher à `missingReferences`, `rejectedSubstitutions` ni
   * `domainReferences`.
   */
  private withoutSideEffects<T>(step: () => T): T {
    const notes = [this.missingReferences, this.rejectedSubstitutions, this.domainReferences];
    const saved = notes.map((note) => [...note]);
    try {
      return step();
    } finally {
      notes.forEach((note, index) => {
        note.clear();
        for (const entry of saved[index]!) note.add(entry);
      });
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
   * Applique les substitutions d'un renvoi, comme `do_inclusion_substitutions` (SetupString.pl), par
   * `applyInclusionSubstitutions` du moteur : « s/motif/remplacement/drapeaux » évalué à la façon de
   * Perl, ou sélection de lignes (« 2 », « 2-4 », « !2 »). Une expression non reconnue, ou une
   * sélection qui commence à la ligne 0, va dans `rejectedSubstitutions` et le texte reste inchangé.
   * @param text Texte visé, terminé par un saut de ligne comme dans Perl : `$` et `.` en dépendent.
   * @param substitutions Partie « substitutions » du renvoi, vide s'il n'y en a pas.
   * @returns Le texte substitué. Il peut avoir perdu son saut de ligne final.
   */
  applySubstitutions(text: string, substitutions: string): string {
    const result = applyInclusionSubstitutions(text, substitutions);
    for (const substitution of result.rejectedSubstitutions) this.rejectedSubstitutions.add(substitution);
    return result.text;
  }
}

/**
 * Parents cités par le préambule d'un fichier (lignes « @Parent », sans section), dans l'ordre :
 * le premier qui a une section la donne (SetupString.pl l. 796-802, `||=`).
 * @param sections Sections lues par `readFile`, préambule compris.
 */
function listPreambleParents(sections: readonly CorpusSection[]): string[] {
  const preamble = sections.find((section) => section.name === PREAMBLE_SECTION_NAME);
  const parents: string[] = [];
  for (const line of preamble?.lines ?? []) {
    const match = INCLUSION_PATTERN.exec(line);
    if (match?.[1] && !match[2]) parents.push(match[1].trim());
  }
  return parents;
}

/**
 * Variantes d'une section, lignes brutes (renvois ancrés). Deux descriptions égales : même texte
 * source ; ses renvois suivent alors la règle de `isDomainDependentInclusion`.
 * @param sections Variantes d'une même section, dans l'ordre de `listSections`.
 */
function describeVariants(sections: readonly CorpusSection[]): string {
  return JSON.stringify(
    sections.map(({ variantCondition, lines, isDayDependent }) => [variantCondition, lines, isDayDependent]),
  );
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
 * Texte écrit dans la base pour une section qui n'est pas gardée brute : espaces de fin ôtés. S'il
 * dépend du contexte (renvoi gardé), ses lignes, déjà traitées pour 1960, sont échappées
 * (`escapeFixedText` : « ~ » devant une ligne qui commence par une parenthèse ou par « ~ ») ; le moteur leur
 * appliquera les conditions sans les changer (ADR 0008, section 4.5, point 3). Pas d'échappement
 * pour un préambule : le moteur ne lui applique jamais les conditions.
 * @param text Texte résolu, lignes déjà traitées et renvois gardés.
 * @param sectionName Nom de la section.
 * @param isDayDependent Le texte garde-t-il un renvoi ?
 */
function finishStoredText(text: string, sectionName: string, isDayDependent: boolean): string {
  const trimmedText = text.replace(/\s+$/, '');
  return isDayDependent && sectionName !== PREAMBLE_SECTION_NAME ? escapeFixedText(trimmedText) : trimmedText;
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

/**
 * Les lignes portent-elles une condition ? Vrai si `processConditionalLines` les change ou n'a pas pu
 * tout trancher : une condition disparaît toujours de ce qu'il rend.
 * @param lines Lignes brutes d'un fichier.
 */
function hasConditionalLines(lines: readonly string[]): boolean {
  const processed = processConditionalLines([...lines]);
  return processed.isDayDependent || processed.lines.join('\n') !== lines.join('\n');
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
 * Lignes d'un fichier, comme `do_read` (DivinumOfficium/FileIO.pm) : marque d'ordre des octets (BOM,
 * U+FEFF) retirée en tête, lignes coupées sur « \r?\n ».
 */
function splitFileLines(rawText: string): string[] {
  return rawText.replace(/^\uFEFF/, '').split(/\r?\n/);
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
  for (const line of splitFileLines(rawText)) {
    const match = line.startsWith('[') ? SECTION_HEADER_PATTERN.exec(line) : null;
    if (match) currentSection = startSection(sections, match[1]!, (match[3] ?? '').trim());
    else currentSection?.lines.push(line);
  }
  for (const section of sections) settleSectionLines(section);
  return sections;
}
