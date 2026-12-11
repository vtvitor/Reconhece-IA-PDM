import 'react-native-gesture-handler';
import React from 'react';
import {ActivityIndicator,View,Text,Platform} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {NavigationContainer} from '@react-navigation/native';
import {createDrawerNavigator} from '@react-navigation/drawer';
import {createStackNavigator} from '@react-navigation/stack';
import {SessionProvider,useSession} from './src/session';
import PaginaInicial from './screens/paginaInicial';
import ScanRosto from './screens/scanRosto';
import Calendario from './screens/calendario';
import Frequencia from './screens/frequencia';
import JustificarFalta from './screens/justificarFalta';
import Login from './screens/login';
import Multimidia from './screens/multimidia';
import Mapa from './screens/mapa';
import Notificacoes from './screens/notificacoes';
const Drawer=createDrawerNavigator(),Stack=createStackNavigator();
function FrequenciaStack(){return <Stack.Navigator><Stack.Screen name="FrequenciaHome" component={Frequencia} options={{headerShown:false}}/><Stack.Screen name="JustificarFalta" component={JustificarFalta} options={{title:'Justificar falta'}}/></Stack.Navigator>;}
function Routes(){const {ready,user}=useSession();if(!ready)return <View style={{flex:1,justifyContent:'center'}}><ActivityIndicator/></View>;return <NavigationContainer key={user?String(user.id):'login'}>{user?<Drawer.Navigator initialRouteName="PaginaInicial"><Drawer.Screen name="PaginaInicial" component={PaginaInicial} options={{title:'Página inicial'}}/><Drawer.Screen name="Scanner de Rosto" component={ScanRosto} options={{title:'Registrar presença'}}/><Drawer.Screen name="Calendario" component={Calendario} options={{title:'Calendário'}}/><Drawer.Screen name="Frequencia" component={FrequenciaStack} options={{title:'Frequência'}}/><Drawer.Screen name="Multimídia" component={Multimidia}/><Drawer.Screen name="Mapa" component={Mapa}/><Drawer.Screen name="Notificações" component={Notificacoes}/></Drawer.Navigator>:<Stack.Navigator screenOptions={{headerShown:false}}><Stack.Screen name="Login" component={Login}/></Stack.Navigator>}</NavigationContainer>;}
export default function App(){return <GestureHandlerRootView style={{flex:1}}><SessionProvider><Routes/></SessionProvider></GestureHandlerRootView>;}
