import {env} from './config.ts';
import {AppError} from './errors.ts';
/** This is a retained local training capability, never a hospital integration. */
export function hospitalSimulationEnabled(settings:Record<string,string|undefined>=env){
 return settings.LOCAL_FICTIONAL_DEMO_ENABLED==='true'&&['development','test'].includes(settings.NODE_ENV||'development')&&!['VERCEL','NETLIFY','RENDER','RAILWAY_ENVIRONMENT','FLY_APP_NAME','K_SERVICE','WEBSITE_SITE_NAME','AWS_LAMBDA_FUNCTION_NAME'].some(key=>!!settings[key]);
}
export function assertHospitalSimulation(){
 if(!hospitalSimulationEnabled())throw new AppError(403,'HOSPITAL_SIMULATION_UNAVAILABLE','Hospital coordination is a local training simulation and is unavailable here. This app does not contact emergency services.');
}
