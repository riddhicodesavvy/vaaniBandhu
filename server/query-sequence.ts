// A PostgreSQL client is one ordered protocol connection. Delay each query until
// its predecessor completes; never submit eager Promise.all queries on it.
export async function querySequence<const T extends readonly (()=>Promise<unknown>)[]>(queries:T):Promise<{[K in keyof T]:Awaited<ReturnType<T[K]>>}>{
 const results:unknown[]=[];
 for(const query of queries)results.push(await query());
 return results as {[K in keyof T]:Awaited<ReturnType<T[K]>>};
}
