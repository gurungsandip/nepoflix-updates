const API = 'https://archive.org/advancedsearch.php';
const RIGHTS_QUERY = 'mediatype:movies AND licenseurl:http*publicdomain*';

function escapePhrase(value) {
  return String(value || '').replace(/[\\"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}

async function searchItems(query, page, providerContext) {
  const url = new URL(API);
  url.searchParams.set('q', query);
  url.searchParams.set('rows', '12');
  url.searchParams.set('page', String(Math.max(1, Number(page) || 1)));
  url.searchParams.set('output', 'json');
  url.searchParams.append('sort[]', 'downloads desc');
  for (const field of ['identifier', 'title', 'year', 'licenseurl', 'creator']) {
    url.searchParams.append('fl[]', field);
  }

  const response = await providerContext.axios.get(url.href);
  let payload = response?.data;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      throw new Error('Internet Archive returned an unreadable search response.');
    }
  }
  const docs = payload?.response?.docs;
  if (!Array.isArray(docs)) throw new Error('Internet Archive returned an unexpected search response.');

  return docs
    .filter(item => item && typeof item.identifier === 'string' && typeof item.licenseurl === 'string')
    .map(item => ({
      id: item.identifier,
      title: item.title || item.identifier,
      link: `https://archive.org/details/${encodeURIComponent(item.identifier)}`,
      image: `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`,
      type: 'movie',
      year: item.year ? String(item.year) : '',
      creator: item.creator || '',
      licenseUrl: item.licenseurl,
      sourceUrl: `https://archive.org/details/${encodeURIComponent(item.identifier)}`,
    }));
}

export default {
  async getPosts({ filter = '', page = 1, providerContext }) {
    const collection = filter === 'collection:prelinger' ? 'collection:prelinger AND ' : '';
    return searchItems(`${collection}${RIGHTS_QUERY}`, page, providerContext);
  },

  async getSearchPosts({ searchQuery = '', page = 1, providerContext }) {
    const phrase = escapePhrase(searchQuery);
    if (!phrase) return [];
    const collection = `(${RIGHTS_QUERY}) AND (title:"${phrase}" OR description:"${phrase}" OR creator:"${phrase}")`;
    return searchItems(collection, page, providerContext);
  },
};
