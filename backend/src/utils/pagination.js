function parsePagination(page, limit, defaultLimit = 10, maxLimit = 50) {
  const parsedPage = Number.parseInt(page, 10);
  const parsedLimit = Number.parseInt(limit, 10);

  return {
    page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
    limit:
      Number.isFinite(parsedLimit) && parsedLimit >= 1
        ? Math.min(maxLimit, parsedLimit)
        : defaultLimit,
  };
}

module.exports = {
  parsePagination,
};
