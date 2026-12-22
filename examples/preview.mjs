import {createMockHost} from "@cubee-slide/cubee-console-sdk/testing";

const host = createMockHost({permissions:{read:["power"], write:["power"]}, telemetry:{power:false}});
host.sdk.onCommand(({status}) => console.log(status));
await host.sdk.device.setProperty("power", true);
console.log("power =", host.sdk.device.getProperty("power"));
host.dispose();
