import {beforeEach,expect,it,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const resource=vi.hoisted(()=>vi.fn());
vi.mock('../web/src/hooks/useScopedResource.ts',()=>({useScopedResource:resource}));
import WorkforceScreen from '../web/src/features/workspace/WorkforceScreen.tsx';
import {copy} from '../web/src/i18n-v2.ts';
beforeEach(()=>{vi.clearAllMocks();resource.mockReturnValue({data:null,loading:true,error:null});});
it.each(['en','hi','bn','ta'] as const)('hospital direct workforce navigation explains refusal before fetching domain records: %s',locale=>{
 const w:any={locale,identity:{principal:{role:'hospital'}},api:vi.fn()};
 const html=renderToStaticMarkup(createElement(WorkforceScreen,{w,voice:{} as any,navigate:()=>{},speak:()=>{}}));
 expect(html).toContain('role="alert"');expect(html).toContain(copy(locale).roleDenied);expect(resource).not.toHaveBeenCalled();expect(w.api).not.toHaveBeenCalled();
});
